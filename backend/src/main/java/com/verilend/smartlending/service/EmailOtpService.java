package com.verilend.smartlending.service;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.entity.EmailOtpVerification;
import com.verilend.smartlending.enums.UserRole;
import com.verilend.smartlending.exception.BusinessRuleException;
import com.verilend.smartlending.exception.ConflictException;
import com.verilend.smartlending.exception.ExternalServiceUnavailableException;
import com.verilend.smartlending.integration.identity.LenderBankVerificationService;
import com.verilend.smartlending.repository.EmailOtpVerificationRepository;
import com.verilend.smartlending.repository.UserRepository;
import com.verilend.smartlending.util.HashUtil;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;

/**
 * Cryptographic 6-digit Email OTP verification service.
 * Stores SHA-256 OTP digests (never plaintext), enforces expiry and max failed attempts,
 * and blocks LENDER bank impersonators before an OTP is even issued.
 */
@Service
public class EmailOtpService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final EmailOtpVerificationRepository otpRepository;
    private final UserRepository userRepository;
    private final LenderBankVerificationService lenderBankVerificationService;
    private final AuditService auditService;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final boolean requireVerifiedRegistration;
    private final String mailHost;
    private final String mailUsername;
    private final String mailFrom;
    private final String lenderSandboxRecipient;
    private final long expirySeconds;
    private final int maxAttempts;

    public EmailOtpService(
            EmailOtpVerificationRepository otpRepository,
            UserRepository userRepository,
            LenderBankVerificationService lenderBankVerificationService,
            AuditService auditService,
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.otp.require-verified-registration:true}") boolean requireVerifiedRegistration,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${app.mail.from:noreply@verilend.local}") String mailFrom,
            @Value("${app.mail.lender-sandbox-recipient:}") String lenderSandboxRecipient,
            @Value("${app.otp.expiry-seconds:300}") long expirySeconds,
            @Value("${app.otp.max-attempts:5}") int maxAttempts) {
        this.otpRepository = otpRepository;
        this.userRepository = userRepository;
        this.lenderBankVerificationService = lenderBankVerificationService;
        this.auditService = auditService;
        this.mailSenderProvider = mailSenderProvider;
        this.requireVerifiedRegistration = requireVerifiedRegistration;
        this.mailHost = mailHost == null ? "" : mailHost.trim();
        this.mailUsername = mailUsername == null ? "" : mailUsername.trim();
        this.mailFrom = mailFrom == null ? "" : mailFrom.trim();
        this.lenderSandboxRecipient = lenderSandboxRecipient == null ? "" : lenderSandboxRecipient.trim();
        this.expirySeconds = expirySeconds;
        this.maxAttempts = maxAttempts;
    }

    @Transactional
    public AuthDtos.OtpSentResponse sendRegistrationOtp(AuthDtos.SendOtpRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists.", "EMAIL_ALREADY_EXISTS");
        }

        if (request.role() == UserRole.LENDER) {
            lenderBankVerificationService.verifyLenderInstitution(normalizedEmail, request.bankCode());
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null || mailHost.isEmpty() || mailUsername.isEmpty()) {
            throw new ExternalServiceUnavailableException(
                    "SMTP mail server is not configured. Set MAIL_HOST, MAIL_USERNAME, and MAIL_PASSWORD environment variables to send OTP emails.",
                    "MAIL_SERVICE_UNAVAILABLE"
            );
        }

        int numericCode = 100000 + SECURE_RANDOM.nextInt(900000);
        String otpCode = String.valueOf(numericCode);
        long expiresAtEpochMs = System.currentTimeMillis() + (expirySeconds * 1000L);
        Instant expiresAt = Instant.ofEpochMilli(expiresAtEpochMs);

        otpRepository.deleteByEmailIgnoreCase(normalizedEmail);

        EmailOtpVerification record = new EmailOtpVerification();
        record.setEmail(normalizedEmail);
        record.setOtpHash(hashOtp(normalizedEmail, otpCode));
        record.setPurpose("REGISTRATION");
        record.setVerified(false);
        record.setAttempts(0);
        record.setExpiresAt(expiresAt);
        record.setExpiresAtEpochMs(expiresAtEpochMs);
        otpRepository.save(record);

        UserRole role = request.role();
        boolean routedToSandbox = role == UserRole.LENDER && !lenderSandboxRecipient.isEmpty();
        String deliveryTarget = routedToSandbox ? lenderSandboxRecipient : normalizedEmail;

        dispatchOtpEmail(mailSender, deliveryTarget, normalizedEmail, otpCode, role);

        auditService.recordEvent(
                null,
                "OTP_SENT_SMTP",
                "EMAIL_VERIFICATION",
                normalizedEmail,
                Map.of(
                        "role", role != null ? role.name() : "BORROWER",
                        "routedToSandbox", routedToSandbox,
                        "expiresAt", expiresAt.toString()
                )
        );

        String notice = routedToSandbox
                ? "A 6-digit bank verification OTP for " + normalizedEmail + " was routed to your test inbox (" + deliveryTarget + ")."
                : "A 6-digit verification OTP has been emailed to " + normalizedEmail + ".";

        return new AuthDtos.OtpSentResponse(
                normalizedEmail,
                expiresAt,
                "SMTP",
                notice
        );
    }

    private void dispatchOtpEmail(
            JavaMailSender mailSender,
            String deliveryTarget,
            String accountEmail,
            String otpCode,
            UserRole role) {
        SimpleMailMessage message = new SimpleMailMessage();
        String senderAddress = !mailFrom.isEmpty() ? mailFrom : mailUsername;
        message.setFrom(senderAddress);
        message.setTo(deliveryTarget);
        message.setSubject("VeriLend Verification Code (" + accountEmail + "): " + otpCode);
        message.setText(
                "Hello,\n\n"
                        + "Your VeriLend 6-digit email verification code for "
                        + (role != null ? role.name() : "BORROWER")
                        + " account (" + accountEmail + ") is:\n\n"
                        + "    " + otpCode + "\n\n"
                        + "This code expires in " + (expirySeconds / 60) + " minutes.\n"
                        + "If you did not request this code, please ignore this email.\n\n"
                        + "— VeriLend Security Team"
        );
        try {
            mailSender.send(message);
        } catch (MailException ex) {
            throw new ExternalServiceUnavailableException(
                    "Unable to deliver OTP email via SMTP: " + ex.getMessage(),
                    "MAIL_DELIVERY_FAILED",
                    ex
            );
        }
    }

    @Transactional(noRollbackFor = BusinessRuleException.class)
    public AuthDtos.VerifyOtpResponse verifyOtp(AuthDtos.VerifyOtpRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        String code = request.otpCode() == null ? "" : request.otpCode().trim();

        EmailOtpVerification record = otpRepository.findTopByEmailIgnoreCaseOrderByIdDesc(normalizedEmail)
                .orElseThrow(() -> new BusinessRuleException(
                        "No OTP requested for this email. Send an OTP first.",
                        "OTP_NOT_FOUND"
                ));

        if (System.currentTimeMillis() > record.getExpiresAtEpochMs()) {
            throw new BusinessRuleException("OTP has expired. Request a new code.", "OTP_EXPIRED");
        }

        if (record.getAttempts() >= maxAttempts) {
            throw new BusinessRuleException(
                    "Maximum OTP attempts exceeded. Request a new verification code.",
                    "OTP_MAX_ATTEMPTS_EXCEEDED"
            );
        }

        String candidateHash = hashOtp(normalizedEmail, code);
        boolean matches = MessageDigest.isEqual(
                record.getOtpHash().getBytes(StandardCharsets.UTF_8),
                candidateHash.getBytes(StandardCharsets.UTF_8)
        );

        if (!matches) {
            record.setAttempts(record.getAttempts() + 1);
            otpRepository.save(record);
            int remaining = Math.max(0, maxAttempts - record.getAttempts());
            throw new BusinessRuleException(
                    "Invalid OTP code. " + remaining + " attempt(s) remaining.",
                    "INVALID_OTP"
            );
        }

        record.setVerified(true);
        record.setVerifiedAt(Instant.now());
        otpRepository.save(record);

        auditService.recordEvent(
                null,
                "EMAIL_OTP_VERIFIED",
                "EMAIL_VERIFICATION",
                normalizedEmail,
                Map.of("verified", true)
        );

        return new AuthDtos.VerifyOtpResponse(normalizedEmail, true, "Email OTP verified successfully.");
    }

    @Transactional(noRollbackFor = BusinessRuleException.class)
    public boolean consumeVerifiedRegistrationOtp(String email, String inlineOtpCode) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        if (inlineOtpCode != null && !inlineOtpCode.isBlank()) {
            var existing = otpRepository.findTopByEmailIgnoreCaseOrderByIdDesc(normalizedEmail).orElse(null);
            if (existing == null || !existing.isVerified()) {
                verifyOtp(new AuthDtos.VerifyOtpRequest(normalizedEmail, inlineOtpCode.trim()));
            }
        }

        EmailOtpVerification record = otpRepository.findTopByEmailIgnoreCaseOrderByIdDesc(normalizedEmail)
                .orElse(null);

        if (record != null && record.isVerified() && System.currentTimeMillis() <= record.getExpiresAtEpochMs()) {
            otpRepository.deleteByEmailIgnoreCase(normalizedEmail);
            return true;
        }

        if (requireVerifiedRegistration) {
            throw new BusinessRuleException(
                    "Email OTP verification is required before completing registration.",
                    "EMAIL_OTP_REQUIRED"
            );
        }
        return false;
    }

    private String hashOtp(String normalizedEmail, String otpCode) {
        return HashUtil.sha256Hex(normalizedEmail + ":" + otpCode);
    }
}

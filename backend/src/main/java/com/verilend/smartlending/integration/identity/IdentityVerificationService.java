package com.verilend.smartlending.integration.identity;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.entity.BorrowerProfile;
import com.verilend.smartlending.entity.IdentityVerification;
import com.verilend.smartlending.entity.User;
import com.verilend.smartlending.enums.IdentityVerificationStatus;
import com.verilend.smartlending.exception.BusinessRuleException;
import com.verilend.smartlending.exception.ResourceNotFoundException;
import com.verilend.smartlending.repository.BorrowerProfileRepository;
import com.verilend.smartlending.repository.IdentityVerificationRepository;
import com.verilend.smartlending.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;

/**
 * Hackathon-safe Digital Identity Verification Service.
 *
 * Uses synthetic credentials or signed proof concepts. When an X.509 issuer public key
 * is configured via app.identity.issuer-public-key, validates the credential signature
 * cryptographically; otherwise executes clearly-labeled demo verification.
 *
 * Never claims verification via Aadhaar, PAN, or government identity authorities.
 */
@Service
public class IdentityVerificationService {

    public static final String DEMO_DISCLAIMER =
            "Demo/Synthetic digital identity verification only. Not verified by Aadhaar, PAN, or any government authority.";

    private final UserRepository userRepository;
    private final BorrowerProfileRepository borrowerProfileRepository;
    private final IdentityVerificationRepository identityVerificationRepository;
    private final AuditService auditService;
    private final String issuerPublicKeyBase64;

    public IdentityVerificationService(
            UserRepository userRepository,
            BorrowerProfileRepository borrowerProfileRepository,
            IdentityVerificationRepository identityVerificationRepository,
            AuditService auditService,
            @Value("${app.identity.issuer-public-key:}") String issuerPublicKeyBase64) {
        this.userRepository = userRepository;
        this.borrowerProfileRepository = borrowerProfileRepository;
        this.identityVerificationRepository = identityVerificationRepository;
        this.auditService = auditService;
        this.issuerPublicKeyBase64 = issuerPublicKeyBase64 == null ? "" : issuerPublicKeyBase64.trim();
    }

    @Transactional
    public AuthDtos.IdentityVerificationDto verifyIdentity(
            Long userId,
            AuthDtos.IdentityVerifyRequest request) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found", "USER_NOT_FOUND"));

        if (request.credentialReference().toUpperCase().matches(".*(AADHAAR|PAN_CARD|SSN).*")) {
            throw new BusinessRuleException(
                    "Real government identity documents (Aadhaar, PAN, SSN) are strictly prohibited.",
                    "PROHIBITED_IDENTITY_DOCUMENT"
            );
        }

        boolean signatureValid = verifyCredentialSignatureIfConfigured(
                request.credentialReference(),
                request.signaturePayload()
        );
        if (!signatureValid) {
            throw new BusinessRuleException(
                    "Digital identity credential signature validation failed.",
                    "INVALID_CREDENTIAL_SIGNATURE"
            );
        }

        IdentityVerification record = new IdentityVerification();
        record.setUser(user);
        record.setVerificationStatus(IdentityVerificationStatus.DEMO_VERIFIED);
        record.setVerificationMethod(request.verificationMethod());
        record.setCredentialReference(request.credentialReference());
        record.setSignaturePayload(request.signaturePayload());
        record.setDemoVerification(true);
        record.setVerifiedAt(Instant.now());
        IdentityVerification saved = identityVerificationRepository.save(record);

        borrowerProfileRepository.findByUserId(userId).ifPresent(profile -> {
            profile.setIdentityVerificationStatus(IdentityVerificationStatus.DEMO_VERIFIED);
            borrowerProfileRepository.save(profile);
        });

        auditService.recordEvent(
                userId,
                "IDENTITY_VERIFIED",
                "IDENTITY_VERIFICATION",
                String.valueOf(saved.getId()),
                Map.of(
                        "method", saved.getVerificationMethod(),
                        "credentialReference", saved.getCredentialReference(),
                        "demoVerification", true
                )
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public AuthDtos.IdentityVerificationDto getLatestVerification(Long userId) {
        IdentityVerification latest = identityVerificationRepository.findTopByUserIdOrderByIdDesc(userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No identity verification record found for user.", "IDENTITY_NOT_FOUND"));
        return toDto(latest);
    }

    private boolean verifyCredentialSignatureIfConfigured(String credentialRef, String signaturePayload) {
        if (issuerPublicKeyBase64.isEmpty()) {
            return true; // Demo sandbox mode when no issuer public key is configured
        }
        if (signaturePayload == null || signaturePayload.isBlank()) {
            return false;
        }
        try {
            byte[] keyBytes = Base64.getDecoder().decode(issuerPublicKeyBase64);
            PublicKey publicKey = KeyFactory.getInstance("RSA")
                    .generatePublic(new X509EncodedKeySpec(keyBytes));
            Signature sig = Signature.getInstance("SHA256withRSA");
            sig.initVerify(publicKey);
            sig.update(credentialRef.getBytes(StandardCharsets.UTF_8));
            return sig.verify(Base64.getDecoder().decode(signaturePayload));
        } catch (Exception ex) {
            return false;
        }
    }

    private AuthDtos.IdentityVerificationDto toDto(IdentityVerification entity) {
        return new AuthDtos.IdentityVerificationDto(
                entity.getId(),
                entity.getUser().getId(),
                entity.getVerificationStatus(),
                entity.getVerificationMethod(),
                entity.getCredentialReference(),
                entity.isDemoVerification(),
                DEMO_DISCLAIMER,
                entity.getVerifiedAt()
        );
    }
}

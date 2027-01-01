package com.verilend.smartlending.service;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.entity.BorrowerProfile;
import com.verilend.smartlending.entity.LenderProfile;
import com.verilend.smartlending.entity.RefreshToken;
import com.verilend.smartlending.entity.User;
import com.verilend.smartlending.enums.*;
import com.verilend.smartlending.exception.BusinessRuleException;
import com.verilend.smartlending.exception.ConflictException;
import com.verilend.smartlending.exception.ResourceNotFoundException;
import com.verilend.smartlending.integration.identity.LenderBankVerificationService;
import com.verilend.smartlending.repository.BorrowerProfileRepository;
import com.verilend.smartlending.repository.LenderProfileRepository;
import com.verilend.smartlending.repository.RefreshTokenRepository;
import com.verilend.smartlending.repository.UserRepository;
import com.verilend.smartlending.security.AuthenticatedUser;
import com.verilend.smartlending.security.JwtService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final BorrowerProfileRepository borrowerProfileRepository;
    private final LenderProfileRepository lenderProfileRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final AuditService auditService;
    private final EmailOtpService emailOtpService;
    private final LenderBankVerificationService lenderBankVerificationService;
    private final long refreshExpirationMs;

    public AuthService(
            UserRepository userRepository,
            BorrowerProfileRepository borrowerProfileRepository,
            LenderProfileRepository lenderProfileRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager,
            AuditService auditService,
            EmailOtpService emailOtpService,
            LenderBankVerificationService lenderBankVerificationService,
            @Value("${app.jwt.refresh-expiration-ms}") long refreshExpirationMs) {
        this.userRepository = userRepository;
        this.borrowerProfileRepository = borrowerProfileRepository;
        this.lenderProfileRepository = lenderProfileRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
        this.auditService = auditService;
        this.emailOtpService = emailOtpService;
        this.lenderBankVerificationService = lenderBankVerificationService;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    @Transactional
    public AuthDtos.AuthResponse register(AuthDtos.RegisterRequest request) {
        return createAccount(request, true);
    }

    @Transactional
    public AuthDtos.AuthResponse registerSeedUser(AuthDtos.RegisterRequest request) {
        return createAccount(request, false);
    }

    private AuthDtos.AuthResponse createAccount(AuthDtos.RegisterRequest request, boolean enforceOtp) {
        if (userRepository.existsByEmailIgnoreCase(request.email())) {
            throw new ConflictException("An account with this email already exists.", "EMAIL_ALREADY_EXISTS");
        }

        LenderBankVerificationService.RegisteredBank verifiedBank = null;
        if (request.role() == UserRole.LENDER) {
            verifiedBank = lenderBankVerificationService.verifyLenderInstitution(
                    request.email(), request.bankCode());
        }

        boolean emailVerified = !enforceOtp
                || emailOtpService.consumeVerifiedRegistrationOtp(request.email(), request.otpCode());

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(request.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(request.role());
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(emailVerified);
        User savedUser = userRepository.save(user);

        if (request.role() == UserRole.BORROWER) {
            BorrowerProfile bp = new BorrowerProfile();
            bp.setUser(savedUser);
            bp.setEmploymentType(request.employmentType() != null
                    ? request.employmentType() : EmploymentType.FULL_TIME);
            bp.setEmployerName(request.employerName() != null && !request.employerName().isBlank()
                    ? request.employerName().trim() : "Synthetic Demo Employer");
            bp.setJobTitle(request.jobTitle() != null && !request.jobTitle().isBlank()
                    ? request.jobTitle().trim() : "Specialist");
            bp.setMonthlyIncome(request.monthlyIncome() != null
                    ? request.monthlyIncome() : new BigDecimal("6000.00"));
            bp.setEmploymentLength(request.employmentLength() != null ? request.employmentLength() : 24);
            bp.setExistingDebt(request.existingDebt() != null ? request.existingDebt() : BigDecimal.ZERO);
            bp.setSyntheticPhone(request.syntheticPhone() != null
                    ? request.syntheticPhone() : "+1 (555) 010-0000");
            bp.setLocation(request.location() != null ? request.location() : "Austin, TX");
            bp.setIdentityVerificationStatus(IdentityVerificationStatus.UNVERIFIED);
            borrowerProfileRepository.save(bp);
        } else if (request.role() == UserRole.LENDER) {
            LenderProfile lp = new LenderProfile();
            lp.setUser(savedUser);
            String instName = (request.institutionName() != null && !request.institutionName().isBlank())
                    ? request.institutionName().trim()
                    : (verifiedBank != null ? verifiedBank.officialName() : "Aegis Institutional Credit Desk");
            lp.setInstitutionName(instName);
            lp.setTitle(request.lenderTitle() != null && !request.lenderTitle().isBlank()
                    ? request.lenderTitle().trim() : "Credit Underwriter");
            lp.setBankCode(verifiedBank != null ? verifiedBank.bankCode() : null);
            lp.setBankVerified(verifiedBank != null);
            lenderProfileRepository.save(lp);
        }

        auditService.recordEvent(
                savedUser.getId(),
                "USER_REGISTERED",
                "USER",
                String.valueOf(savedUser.getId()),
                Map.of(
                        "email", savedUser.getEmail(),
                        "role", savedUser.getRole().name(),
                        "emailVerified", savedUser.isEmailVerified(),
                        "bankVerified", verifiedBank != null
                )
        );

        return issueTokens(savedUser);
    }

    @Transactional
    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email().trim().toLowerCase(), request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        auditService.recordEvent(
                user.getId(),
                "USER_LOGIN",
                "USER",
                String.valueOf(user.getId()),
                Map.of("email", user.getEmail(), "role", user.getRole().name())
        );

        return issueTokens(user);
    }

    @Transactional
    public AuthDtos.AuthResponse refresh(AuthDtos.RefreshTokenRequest request) {
        RefreshToken existing = refreshTokenRepository.findByToken(request.refreshToken())
                .orElseThrow(() -> new BusinessRuleException("Invalid refresh token.", "INVALID_REFRESH_TOKEN"));

        if (existing.isRevoked() || existing.getExpiresAt().isBefore(Instant.now())) {
            throw new BusinessRuleException("Refresh token has expired or been revoked.", "REFRESH_TOKEN_EXPIRED");
        }

        existing.setRevoked(true);
        refreshTokenRepository.save(existing);

        return issueTokens(existing.getUser());
    }

    @Transactional
    public void logout(AuthenticatedUser currentUser, AuthDtos.LogoutRequest request) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found", "USER_NOT_FOUND"));

        if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            refreshTokenRepository.findByToken(request.refreshToken()).ifPresent(rt -> {
                if (rt.getUser().getId().equals(user.getId())) {
                    rt.setRevoked(true);
                    refreshTokenRepository.save(rt);
                }
            });
        } else {
            refreshTokenRepository.findAllByUserAndRevokedFalse(user).forEach(rt -> {
                rt.setRevoked(true);
                refreshTokenRepository.save(rt);
            });
        }
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserProfileDto getCurrentUserProfile(AuthenticatedUser currentUser) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found", "USER_NOT_FOUND"));
        return buildUserProfileDto(user);
    }

    private AuthDtos.AuthResponse issueTokens(User user) {
        String accessToken = jwtService.generateAccessToken(user);

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setToken(UUID.randomUUID().toString() + "." + UUID.randomUUID());
        refreshToken.setExpiresAt(Instant.now().plusMillis(refreshExpirationMs));
        refreshToken.setRevoked(false);
        refreshTokenRepository.save(refreshToken);

        return new AuthDtos.AuthResponse(
                accessToken,
                refreshToken.getToken(),
                "Bearer",
                jwtService.getAccessExpirationMs(),
                buildUserProfileDto(user)
        );
    }

    private AuthDtos.UserProfileDto buildUserProfileDto(User user) {
        IdentityVerificationStatus idStatus = borrowerProfileRepository.findByUserId(user.getId())
                .map(BorrowerProfile::getIdentityVerificationStatus)
                .orElse(null);
        LenderProfile lenderProfile = lenderProfileRepository.findByUserId(user.getId()).orElse(null);

        return new AuthDtos.UserProfileDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getAccountStatus().name(),
                user.isEmailVerified(),
                idStatus,
                lenderProfile != null ? lenderProfile.getInstitutionName() : null,
                lenderProfile != null ? lenderProfile.getTitle() : null,
                lenderProfile != null ? lenderProfile.getBankCode() : null,
                lenderProfile != null && lenderProfile.isBankVerified(),
                user.getCreatedAt()
        );
    }
}

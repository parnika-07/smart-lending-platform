package com.verilend.smartlending.dto;

import com.verilend.smartlending.enums.EmploymentType;
import com.verilend.smartlending.enums.IdentityVerificationStatus;
import com.verilend.smartlending.enums.UserRole;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank(message = "Full name is required")
            @Size(max = 150)
            String fullName,

            @NotBlank(message = "Email is required")
            @Email(message = "Must be a valid email address")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 100, message = "Password must be 8-100 characters")
            String password,

            @NotNull(message = "Role is required")
            UserRole role,

            // Optional borrower profile fields during BORROWER registration
            EmploymentType employmentType,
            String employerName,
            String jobTitle,
            @DecimalMin(value = "0.00") BigDecimal monthlyIncome,
            @Min(0) Integer employmentLength,
            @DecimalMin(value = "0.00") BigDecimal existingDebt,
            String syntheticPhone,
            String location,

            // Optional lender profile fields during LENDER registration
            String institutionName,
            String lenderTitle,
            String bankCode,
            String otpCode
    ) {
        public RegisterRequest(
                String fullName,
                String email,
                String password,
                UserRole role,
                EmploymentType employmentType,
                String employerName,
                String jobTitle,
                BigDecimal monthlyIncome,
                Integer employmentLength,
                BigDecimal existingDebt,
                String syntheticPhone,
                String location,
                String institutionName,
                String lenderTitle) {
            this(fullName, email, password, role, employmentType, employerName, jobTitle,
                    monthlyIncome, employmentLength, existingDebt, syntheticPhone, location,
                    institutionName, lenderTitle, null, null);
        }
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Valid email is required")
            String email,

            @NotBlank(message = "Password is required")
            String password
    ) {}

    public record RefreshTokenRequest(
            @NotBlank(message = "Refresh token is required")
            String refreshToken
    ) {}

    public record LogoutRequest(
            String refreshToken
    ) {}

    public record SendOtpRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Must be a valid email address")
            String email,

            UserRole role,
            String bankCode
    ) {}

    public record OtpSentResponse(
            String email,
            Instant expiresAt,
            String deliveryMode,
            String message
    ) {}

    public record VerifyOtpRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Must be a valid email address")
            String email,

            @NotBlank(message = "OTP code is required")
            String otpCode
    ) {}

    public record VerifyOtpResponse(
            String email,
            boolean verified,
            String message
    ) {}

    public record UserProfileDto(
            Long id,
            String fullName,
            String email,
            UserRole role,
            String accountStatus,
            boolean emailVerified,
            IdentityVerificationStatus identityVerificationStatus,
            String institutionName,
            String title,
            String bankCode,
            boolean bankVerified,
            Instant createdAt
    ) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresInMs,
            UserProfileDto user
    ) {}

    public record IdentityVerifyRequest(
            @NotBlank(message = "Verification method is required")
            String verificationMethod,

            @NotBlank(message = "Credential reference is required")
            String credentialReference,

            String signaturePayload
    ) {}

    public record IdentityVerificationDto(
            Long id,
            Long userId,
            IdentityVerificationStatus verificationStatus,
            String verificationMethod,
            String credentialReference,
            boolean demoVerification,
            String disclaimer,
            Instant verifiedAt
    ) {}
}

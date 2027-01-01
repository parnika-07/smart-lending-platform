package com.verilend.smartlending.controller;

import com.verilend.smartlending.dto.ApiResponse;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.integration.identity.IdentityVerificationService;
import com.verilend.smartlending.integration.identity.LenderBankVerificationService;
import com.verilend.smartlending.security.AuthenticatedUser;
import com.verilend.smartlending.service.AuthService;
import com.verilend.smartlending.service.EmailOtpService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication & Digital Identity", description = "Registration, Email OTP verification, Lender bank verification, JWT login, refresh, logout, and demo digital identity verification")
public class AuthController {

    private final AuthService authService;
    private final IdentityVerificationService identityVerificationService;
    private final EmailOtpService emailOtpService;
    private final LenderBankVerificationService lenderBankVerificationService;

    public AuthController(
            AuthService authService,
            IdentityVerificationService identityVerificationService,
            EmailOtpService emailOtpService,
            LenderBankVerificationService lenderBankVerificationService) {
        this.authService = authService;
        this.identityVerificationService = identityVerificationService;
        this.emailOtpService = emailOtpService;
        this.lenderBankVerificationService = lenderBankVerificationService;
    }

    @PostMapping("/otp/send")
    @Operation(summary = "Generate and dispatch 6-digit email verification OTP (checks bank domain for LENDER)")
    public ResponseEntity<ApiResponse<AuthDtos.OtpSentResponse>> sendOtp(
            @Valid @RequestBody AuthDtos.SendOtpRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Verification OTP issued",
                emailOtpService.sendRegistrationOtp(request)
        ));
    }

    @PostMapping("/otp/verify")
    @Operation(summary = "Verify 6-digit email OTP before account registration")
    public ResponseEntity<ApiResponse<AuthDtos.VerifyOtpResponse>> verifyOtp(
            @Valid @RequestBody AuthDtos.VerifyOtpRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Email OTP verified",
                emailOtpService.verifyOtp(request)
        ));
    }

    @GetMapping("/lender-banks")
    @Operation(summary = "List authorized institutional bank domains & codes for Lender signup verification")
    public ResponseEntity<ApiResponse<List<LenderBankVerificationService.RegisteredBank>>> listLenderBanks() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Authorized lender institutions retrieved",
                lenderBankVerificationService.listApprovedBanks()
        ));
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new platform user (BORROWER, LENDER, ADMIN, AUDITOR)")
    public ResponseEntity<ApiResponse<AuthDtos.AuthResponse>> register(
            @Valid @RequestBody AuthDtos.RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("User registered successfully", authService.register(request)));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with email and password to receive JWT access and refresh tokens")
    public ResponseEntity<ApiResponse<AuthDtos.AuthResponse>> login(
            @Valid @RequestBody AuthDtos.LoginRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Login successful", authService.login(request)));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue a new JWT access token")
    public ResponseEntity<ApiResponse<AuthDtos.AuthResponse>> refresh(
            @Valid @RequestBody AuthDtos.RefreshTokenRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Token refreshed", authService.refresh(request)));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke refresh token(s) for the authenticated user")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestBody(required = false) AuthDtos.LogoutRequest request) {
        authService.logout(currentUser, request);
        return ResponseEntity.ok(ApiResponse.ok("Logged out successfully", null));
    }

    @GetMapping("/me")
    @Operation(summary = "Get authenticated user profile and role information")
    public ResponseEntity<ApiResponse<AuthDtos.UserProfileDto>> me(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Authenticated user profile retrieved",
                authService.getCurrentUserProfile(currentUser)
        ));
    }

    @PostMapping("/identity/verify")
    @Operation(summary = "Submit synthetic/demo digital identity verification credential")
    public ResponseEntity<ApiResponse<AuthDtos.IdentityVerificationDto>> verifyIdentity(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody AuthDtos.IdentityVerifyRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Demo digital identity verification processed",
                identityVerificationService.verifyIdentity(currentUser.getId(), request)
        ));
    }

    @GetMapping("/identity/status")
    @Operation(summary = "Retrieve latest digital identity verification status for authenticated user")
    public ResponseEntity<ApiResponse<AuthDtos.IdentityVerificationDto>> getIdentityStatus(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Identity verification status retrieved",
                identityVerificationService.getLatestVerification(currentUser.getId())
        ));
    }
}

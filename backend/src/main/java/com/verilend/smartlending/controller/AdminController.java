package com.verilend.smartlending.controller;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.ApiResponse;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.entity.User;
import com.verilend.smartlending.enums.AccountStatus;
import com.verilend.smartlending.exception.ResourceNotFoundException;
import com.verilend.smartlending.repository.BorrowerProfileRepository;
import com.verilend.smartlending.repository.LenderProfileRepository;
import com.verilend.smartlending.repository.UserRepository;
import com.verilend.smartlending.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Operations", description = "Platform-wide user and operational management (ADMIN only)")
public class AdminController {

    private final UserRepository userRepository;
    private final BorrowerProfileRepository borrowerProfileRepository;
    private final LenderProfileRepository lenderProfileRepository;
    private final AuditService auditService;

    public AdminController(
            UserRepository userRepository,
            BorrowerProfileRepository borrowerProfileRepository,
            LenderProfileRepository lenderProfileRepository,
            AuditService auditService) {
        this.userRepository = userRepository;
        this.borrowerProfileRepository = borrowerProfileRepository;
        this.lenderProfileRepository = lenderProfileRepository;
        this.auditService = auditService;
    }

    @GetMapping("/users")
    @Operation(summary = "List all registered platform users")
    public ResponseEntity<ApiResponse<List<AuthDtos.UserProfileDto>>> listUsers() {
        List<AuthDtos.UserProfileDto> users = userRepository.findAll().stream()
                .map(u -> {
                    var idStatus = borrowerProfileRepository.findByUserId(u.getId())
                            .map(bp -> bp.getIdentityVerificationStatus())
                            .orElse(null);
                    var lp = lenderProfileRepository.findByUserId(u.getId()).orElse(null);
                    return new AuthDtos.UserProfileDto(
                            u.getId(),
                            u.getFullName(),
                            u.getEmail(),
                            u.getRole(),
                            u.getAccountStatus().name(),
                            u.isEmailVerified(),
                            idStatus,
                            lp != null ? lp.getInstitutionName() : null,
                            lp != null ? lp.getTitle() : null,
                            lp != null ? lp.getBankCode() : null,
                            lp != null && lp.isBankVerified(),
                            u.getCreatedAt()
                    );
                })
                .toList();
        return ResponseEntity.ok(ApiResponse.ok("Users retrieved", users));
    }

    @PatchMapping("/users/{id}/status")
    @Operation(summary = "Update user account status (ACTIVE or SUSPENDED)")
    public ResponseEntity<ApiResponse<Map<String, Object>>> updateStatus(
            @PathVariable Long id,
            @RequestParam AccountStatus status,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found", "USER_NOT_FOUND"));
        user.setAccountStatus(status);
        userRepository.save(user);

        auditService.recordEvent(
                currentUser.getId(),
                "ADMIN_USER_STATUS_UPDATED",
                "USER",
                String.valueOf(id),
                Map.of("newStatus", status.name())
        );

        return ResponseEntity.ok(ApiResponse.ok(
                "User status updated",
                Map.of("userId", id, "accountStatus", status.name())
        ));
    }
}

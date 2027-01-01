package com.verilend.smartlending.controller;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.ApiResponse;
import com.verilend.smartlending.dto.AuditDtos;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.enums.TransactionType;
import com.verilend.smartlending.integration.blockchain.BlockchainIntegrationService;
import com.verilend.smartlending.integration.ipfs.IpfsStorageService;
import com.verilend.smartlending.integration.ml.MlRiskClientService;
import com.verilend.smartlending.security.AuthenticatedUser;
import com.verilend.smartlending.service.TransactionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "Transactions, Audit & Integrations", description = "Transaction ledger, SHA-256 tamper-evident audit chain verification, and integration health")
public class AuditAndTransactionController {

    private final TransactionService transactionService;
    private final AuditService auditService;
    private final MlRiskClientService mlRiskClientService;
    private final IpfsStorageService ipfsStorageService;
    private final BlockchainIntegrationService blockchainIntegrationService;

    public AuditAndTransactionController(
            TransactionService transactionService,
            AuditService auditService,
            MlRiskClientService mlRiskClientService,
            IpfsStorageService ipfsStorageService,
            BlockchainIntegrationService blockchainIntegrationService) {
        this.transactionService = transactionService;
        this.auditService = auditService;
        this.mlRiskClientService = mlRiskClientService;
        this.ipfsStorageService = ipfsStorageService;
        this.blockchainIntegrationService = blockchainIntegrationService;
    }

    @GetMapping("/transactions")
    @PreAuthorize("hasAnyRole('LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Retrieve transaction history ledger with filters")
    public ResponseEntity<ApiResponse<List<LoanDtos.TransactionDto>>> getTransactions(
            @RequestParam(required = false) TransactionType type,
            @RequestParam(required = false) BlockchainStatus status,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Transaction history retrieved",
                transactionService.getTransactions(type, status, search)
        ));
    }

    @GetMapping("/audit/events")
    @PreAuthorize("hasAnyRole('AUDITOR', 'ADMIN', 'LENDER')")
    @Operation(summary = "Retrieve tamper-evident SHA-256 audit event chain")
    public ResponseEntity<ApiResponse<AuditDtos.AuditEventsResponse>> getAuditEvents() {
        List<AuditDtos.AuditEventDto> events = auditService.getAllEvents();
        return ResponseEntity.ok(ApiResponse.ok(
                "Audit events retrieved",
                new AuditDtos.AuditEventsResponse(events, events.size())
        ));
    }

    @GetMapping("/audit/verify")
    @PreAuthorize("hasAnyRole('AUDITOR', 'ADMIN', 'LENDER')")
    @Operation(summary = "Verify SHA-256 audit hash-chain integrity and detect tampered or broken records")
    public ResponseEntity<ApiResponse<AuditDtos.AuditVerificationResultDto>> verifyAuditLedger(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        AuditDtos.AuditVerificationResultDto result = auditService.verifyLedgerIntegrity();
        auditService.recordEvent(
                currentUser.getId(),
                "AUDIT_LEDGER_VERIFIED",
                "AUDIT_LEDGER",
                "SYSTEM",
                Map.of("valid", result.valid(), "eventsChecked", result.totalEventsChecked())
        );
        return ResponseEntity.ok(ApiResponse.ok(
                result.valid() ? "Audit hash chain verified intact" : "Audit integrity violation detected",
                result
        ));
    }

    @GetMapping("/integrations/status")
    @Operation(summary = "Inspect configuration readiness for PostgreSQL, Python ML, IPFS, and Ethereum Web3j")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getIntegrationStatus() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Integration configuration status retrieved",
                Map.of(
                        "mlService", Map.of(
                                "url", mlRiskClientService.getConfiguredUrl(),
                                "configured", !mlRiskClientService.getConfiguredUrl().isBlank()
                        ),
                        "ipfs", Map.of(
                                "apiUrl", ipfsStorageService.getConfiguredUrl(),
                                "configured", !ipfsStorageService.getConfiguredUrl().isBlank()
                        ),
                        "blockchain", Map.of(
                                "chainId", blockchainIntegrationService.getChainId(),
                                "rpcConfigured", !blockchainIntegrationService.getRpcUrl().isBlank(),
                                "contractConfigured", blockchainIntegrationService.isConfigured()
                        )
                )
        ));
    }
}

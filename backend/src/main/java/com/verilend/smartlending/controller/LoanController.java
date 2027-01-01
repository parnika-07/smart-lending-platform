package com.verilend.smartlending.controller;

import com.verilend.smartlending.dto.ApiResponse;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.dto.RiskDtos;
import com.verilend.smartlending.enums.ApplicationStatus;
import com.verilend.smartlending.enums.RiskCategory;
import com.verilend.smartlending.security.AuthenticatedUser;
import com.verilend.smartlending.service.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/loans")
@Tag(name = "Loans, Risk, Decisions & Repayments", description = "Full loan application lifecycle, ML risk assessment, lender decisions, disbursements, and repayments")
public class LoanController {

    private final LoanApplicationService loanApplicationService;
    private final RiskAssessmentService riskAssessmentService;
    private final LoanDecisionService loanDecisionService;
    private final DisbursementAndRepaymentService disbursementAndRepaymentService;

    public LoanController(
            LoanApplicationService loanApplicationService,
            RiskAssessmentService riskAssessmentService,
            LoanDecisionService loanDecisionService,
            DisbursementAndRepaymentService disbursementAndRepaymentService) {
        this.loanApplicationService = loanApplicationService;
        this.riskAssessmentService = riskAssessmentService;
        this.loanDecisionService = loanDecisionService;
        this.disbursementAndRepaymentService = disbursementAndRepaymentService;
    }

    @PostMapping
    @PreAuthorize("hasRole('BORROWER')")
    @Operation(summary = "Submit a new loan application (BORROWER only)")
    public ResponseEntity<ApiResponse<LoanDtos.LoanApplicationDto>> createLoan(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody LoanDtos.CreateLoanRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Loan application submitted successfully",
                        loanApplicationService.createApplication(currentUser, request)
                ));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "List all loan applications with filtering, search, sorting, and pagination")
    public ResponseEntity<ApiResponse<LoanDtos.PagedResponse<LoanDtos.LoanApplicationDto>>> listLoans(
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) RiskCategory riskCategory,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {

        Sort sort = "asc".equalsIgnoreCase(sortDir)
                ? Sort.by(sortBy).ascending()
                : Sort.by(sortBy).descending();
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)), sort);

        return ResponseEntity.ok(ApiResponse.ok(
                "Loan applications retrieved successfully",
                loanApplicationService.getAllApplications(status, riskCategory, search, pageable)
        ));
    }

    @GetMapping("/my-applications")
    @PreAuthorize("hasRole('BORROWER')")
    @Operation(summary = "List loan applications owned by the authenticated borrower")
    public ResponseEntity<ApiResponse<LoanDtos.PagedResponse<LoanDtos.LoanApplicationDto>>> myApplications(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)),
                Sort.by("createdAt").descending());
        return ResponseEntity.ok(ApiResponse.ok(
                "Borrower loan applications retrieved successfully",
                loanApplicationService.getMyApplications(currentUser, pageable)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Get a single loan application by ID or application reference")
    public ResponseEntity<ApiResponse<LoanDtos.LoanApplicationDto>> getLoan(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Loan application retrieved successfully",
                loanApplicationService.getApplication(id, currentUser)
        ));
    }

    @GetMapping("/{id}/borrower")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN')")
    @Operation(summary = "Get borrower profile and synthetic KYC details for a loan application")
    public ResponseEntity<ApiResponse<LoanDtos.BorrowerDetailDto>> getLoanBorrower(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Borrower details retrieved successfully",
                loanApplicationService.getBorrowerDetails(id, currentUser)
        ));
    }

    @GetMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Get current loan application lifecycle status")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getLoanStatus(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Loan application status retrieved",
                loanApplicationService.getLoanStatus(id, currentUser)
        ));
    }

    @PostMapping("/{id}/risk-assessment")
    @PreAuthorize("hasAnyRole('LENDER', 'ADMIN')")
    @Operation(summary = "Trigger AI/ML credit risk prediction and SHAP explanation via Python ML service")
    public ResponseEntity<ApiResponse<RiskDtos.RiskAssessmentDto>> runRiskAssessment(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Risk assessment completed via Python ML service",
                riskAssessmentService.assessRisk(id, currentUser)
        ));
    }

    @GetMapping("/{id}/risk-assessment")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Retrieve stored AI risk assessment and SHAP explanations")
    public ResponseEntity<ApiResponse<RiskDtos.RiskAssessmentDto>> getRiskAssessment(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Risk assessment retrieved successfully",
                riskAssessmentService.getRiskAssessment(id, currentUser)
        ));
    }

    @PostMapping("/{id}/decision")
    @PreAuthorize("hasRole('LENDER')")
    @Operation(summary = "Submit lender approval or rejection with mandatory reason (LENDER only)")
    public ResponseEntity<ApiResponse<LoanDtos.LoanDecisionDto>> submitDecision(
            @PathVariable String id,
            @Valid @RequestBody LoanDtos.LoanDecisionRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Loan decision recorded successfully",
                loanDecisionService.submitDecision(id, request, currentUser)
        ));
    }

    @GetMapping("/{id}/decision")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Retrieve lender decision for a loan application")
    public ResponseEntity<ApiResponse<LoanDtos.LoanDecisionDto>> getDecision(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Loan decision retrieved successfully",
                loanDecisionService.getDecision(id, currentUser)
        ));
    }

    @PostMapping("/{id}/disburse")
    @PreAuthorize("hasRole('LENDER')")
    @Operation(summary = "Initiate loan disbursement for an APPROVED loan application (LENDER only)")
    public ResponseEntity<ApiResponse<LoanDtos.DisbursementDto>> initiateDisbursement(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Disbursement operation processed",
                disbursementAndRepaymentService.initiateDisbursement(id, currentUser)
        ));
    }

    @PostMapping("/{id}/repayments")
    @PreAuthorize("hasRole('LENDER')")
    @Operation(summary = "Record a loan repayment (LENDER only)")
    public ResponseEntity<ApiResponse<LoanDtos.RepaymentDto>> recordRepayment(
            @PathVariable String id,
            @Valid @RequestBody LoanDtos.RepaymentRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Repayment recorded successfully",
                        disbursementAndRepaymentService.recordRepayment(id, request, currentUser)
                ));
    }

    @GetMapping("/{id}/repayments")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "List repayment transactions for a loan")
    public ResponseEntity<ApiResponse<List<LoanDtos.RepaymentDto>>> getRepayments(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Repayment records retrieved successfully",
                disbursementAndRepaymentService.getRepayments(id, currentUser)
        ));
    }

    @GetMapping("/{id}/repayment-summary")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Get repayment balance summary (original, repaid, outstanding)")
    public ResponseEntity<ApiResponse<LoanDtos.RepaymentSummaryDto>> getRepaymentSummary(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Repayment summary retrieved successfully",
                disbursementAndRepaymentService.getRepaymentSummary(id, currentUser)
        ));
    }

    @GetMapping("/{id}/agreement")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Retrieve structured loan agreement details for viewing and download")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getLoanAgreement(
            @PathVariable String id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        LoanDtos.LoanApplicationDto loan = loanApplicationService.getApplication(id, currentUser);
        LoanDtos.BorrowerDetailDto borrower = loanApplicationService.getBorrowerDetails(id, currentUser);
        Map<String, Object> agreement = new java.util.LinkedHashMap<>();
        agreement.put("applicationReference", loan.applicationReference());
        agreement.put("borrowerName", borrower.fullName());
        agreement.put("borrowerEmail", borrower.syntheticEmail());
        agreement.put("principalAmount", loan.requestedAmount());
        agreement.put("tenureMonths", loan.tenureMonths());
        agreement.put("proposedInterestRate", loan.proposedInterestRate());
        agreement.put("loanPurpose", loan.loanPurpose());
        agreement.put("applicationStatus", loan.applicationStatus());
        agreement.put("decision", loan.decision() != null ? loan.decision().decision() : "PENDING");
        agreement.put("decisionReason", loan.decision() != null ? loan.decision().decisionReason() : "Awaiting underwriting review");
        agreement.put("agreementGeneratedAt", java.time.Instant.now());
        agreement.put("documents", borrower.documents());
        return ResponseEntity.ok(ApiResponse.ok(
                "Loan agreement generated successfully",
                agreement
        ));
    }
}

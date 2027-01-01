package com.verilend.smartlending.dto;

import com.verilend.smartlending.enums.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class LoanDtos {
    private LoanDtos() {}

    public record CreateLoanRequest(
            @NotNull(message = "Requested amount is required")
            @DecimalMin(value = "500.00", message = "Minimum loan amount is $500")
            @DecimalMax(value = "10000000.00", message = "Maximum loan amount is $10,000,000")
            BigDecimal requestedAmount,

            @NotNull(message = "Tenure months is required")
            @Min(value = 3, message = "Minimum tenure is 3 months")
            @Max(value = 120, message = "Maximum tenure is 120 months")
            Integer tenureMonths,

            @DecimalMin(value = "1.00")
            @DecimalMax(value = "40.00")
            BigDecimal proposedInterestRate,

            @NotBlank(message = "Loan purpose is required")
            @Size(max = 255)
            String loanPurpose,

            @DecimalMin(value = "0.00")
            BigDecimal monthlyIncome,

            @Min(value = 0)
            Integer pastLoansCompleted
    ) {}

    public record LoanDecisionRequest(
            @NotNull(message = "Decision is required (APPROVED or REJECTED)")
            DecisionType decision,

            @NotBlank(message = "Decision reason is mandatory")
            @Size(max = 2000)
            String decisionReason
    ) {}

    public record LoanDecisionDto(
            Long id,
            String applicationReference,
            DecisionType decision,
            String decisionReason,
            Instant decisionTimestamp,
            Long lenderId,
            String lenderName,
            String blockchainTransactionHash,
            BlockchainStatus blockchainStatus
    ) {}

    public record DisbursementDto(
            Long id,
            String applicationReference,
            BigDecimal approvedAmount,
            DisbursementStatus disbursementStatus,
            String transactionHash,
            BlockchainStatus blockchainStatus,
            Instant createdAt
    ) {}

    public record LoanApplicationDto(
            Long id,
            String applicationReference,
            Long borrowerId,
            String borrowerName,
            BigDecimal requestedAmount,
            Integer tenureMonths,
            BigDecimal proposedInterestRate,
            String loanPurpose,
            ApplicationStatus applicationStatus,
            RiskCategory aiRiskCategory,
            BigDecimal aiRiskScore,
            LoanDecisionDto decision,
            DisbursementDto disbursement,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record DocumentDto(
            Long id,
            Long applicationId,
            String applicationReference,
            String documentType,
            String ipfsCid,
            String originalFilename,
            String contentType,
            Long fileSizeBytes,
            boolean placeholderCid,
            String verificationStatus,
            Instant uploadedAt
    ) {}

    public record BorrowerDetailDto(
            Long borrowerProfileId,
            Long userId,
            String fullName,
            String syntheticEmail,
            String syntheticPhone,
            String location,
            EmploymentType employmentType,
            String employerName,
            String jobTitle,
            Integer employmentLengthMonths,
            BigDecimal monthlyIncome,
            BigDecimal existingDebt,
            Integer creditHistoryMonths,
            Integer pastLoansCompleted,
            IdentityVerificationStatus identityVerificationStatus,
            String identityDisclaimer,
            List<DocumentDto> documents
    ) {}

    public record RepaymentRequest(
            @NotNull(message = "Repayment amount is required")
            @DecimalMin(value = "0.01", message = "Repayment amount must be greater than zero")
            BigDecimal amount,

            @Size(max = 255)
            String referenceNote
    ) {}

    public record RepaymentDto(
            Long id,
            String applicationReference,
            BigDecimal amount,
            RepaymentStatus repaymentStatus,
            String transactionHash,
            BlockchainStatus blockchainStatus,
            String referenceNote,
            Instant repaymentDate
    ) {}

    public record RepaymentSummaryDto(
            String applicationReference,
            String borrowerName,
            BigDecimal originalLoanAmount,
            BigDecimal totalRepaid,
            BigDecimal outstandingBalance,
            ApplicationStatus applicationStatus,
            List<RepaymentDto> repayments
    ) {}

    public record TransactionDto(
            Long id,
            String applicationReference,
            String borrowerName,
            TransactionType transactionType,
            BigDecimal amount,
            String transactionHash,
            BlockchainStatus blockchainStatus,
            String initiatedBy,
            String notes,
            String failureReason,
            Instant createdAt
    ) {}

    public record PagedResponse<T>(
            List<T> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {}
}

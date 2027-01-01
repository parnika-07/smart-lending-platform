package com.verilend.smartlending.service;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.entity.*;
import com.verilend.smartlending.enums.*;
import com.verilend.smartlending.exception.BusinessRuleException;
import com.verilend.smartlending.exception.ConflictException;
import com.verilend.smartlending.exception.ResourceNotFoundException;
import com.verilend.smartlending.integration.blockchain.BlockchainIntegrationService;
import com.verilend.smartlending.repository.*;
import com.verilend.smartlending.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;

@Service
public class LoanDecisionService {

    private final LoanApplicationService loanApplicationService;
    private final LoanApplicationRepository loanApplicationRepository;
    private final LenderProfileRepository lenderProfileRepository;
    private final LoanDecisionRepository loanDecisionRepository;
    private final TransactionRecordRepository transactionRecordRepository;
    private final BlockchainIntegrationService blockchainIntegrationService;
    private final AuditService auditService;

    public LoanDecisionService(
            LoanApplicationService loanApplicationService,
            LoanApplicationRepository loanApplicationRepository,
            LenderProfileRepository lenderProfileRepository,
            LoanDecisionRepository loanDecisionRepository,
            TransactionRecordRepository transactionRecordRepository,
            BlockchainIntegrationService blockchainIntegrationService,
            AuditService auditService) {
        this.loanApplicationService = loanApplicationService;
        this.loanApplicationRepository = loanApplicationRepository;
        this.lenderProfileRepository = lenderProfileRepository;
        this.loanDecisionRepository = loanDecisionRepository;
        this.transactionRecordRepository = transactionRecordRepository;
        this.blockchainIntegrationService = blockchainIntegrationService;
        this.auditService = auditService;
    }

    @Transactional
    public LoanDtos.LoanDecisionDto submitDecision(
            String idOrRef,
            LoanDtos.LoanDecisionRequest request,
            AuthenticatedUser currentUser) {

        String trimmedReason = request.decisionReason() == null ? "" : request.decisionReason().trim();
        if (trimmedReason.isEmpty()) {
            throw new BusinessRuleException("Decision reason is mandatory.", "EMPTY_DECISION_REASON");
        }

        LoanApplication app = loanApplicationService.resolveLoanEntity(idOrRef);
        if (loanDecisionRepository.findByApplicationId(app.getId()).isPresent()
                || (app.getApplicationStatus() != ApplicationStatus.PENDING
                && app.getApplicationStatus() != ApplicationStatus.UNDER_REVIEW)) {
            throw new ConflictException(
                    "Loan application " + app.getApplicationReference()
                            + " is already finalized with status " + app.getApplicationStatus(),
                    "DUPLICATE_LOAN_DECISION"
            );
        }

        LenderProfile lender = lenderProfileRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Lender profile not found for authenticated lender.", "LENDER_PROFILE_NOT_FOUND"));

        BlockchainIntegrationService.BlockchainOperationResult chainResult =
                request.decision() == DecisionType.APPROVED
                        ? blockchainIntegrationService.approveLoan(app.getApplicationReference(), trimmedReason)
                        : blockchainIntegrationService.rejectLoan(app.getApplicationReference(), trimmedReason);

        LoanDecision decision = new LoanDecision();
        decision.setApplication(app);
        decision.setLender(lender);
        decision.setDecision(request.decision());
        decision.setDecisionReason(trimmedReason);
        decision.setDecisionTimestamp(Instant.now());
        decision.setBlockchainTransactionHash(chainResult.transactionHash());
        decision.setBlockchainStatus(chainResult.status());
        LoanDecision savedDecision = loanDecisionRepository.save(decision);

        app.setApplicationStatus(request.decision() == DecisionType.APPROVED
                ? ApplicationStatus.APPROVED
                : ApplicationStatus.REJECTED);
        loanApplicationRepository.save(app);

        TransactionRecord tx = new TransactionRecord();
        tx.setApplication(app);
        tx.setTransactionType(request.decision() == DecisionType.APPROVED
                ? TransactionType.LOAN_APPROVAL
                : TransactionType.LOAN_REJECTION);
        tx.setAmount(app.getRequestedAmount());
        tx.setTransactionHash(chainResult.transactionHash());
        tx.setBlockchainStatus(chainResult.status());
        tx.setInitiatedBy(lender.getUser().getFullName() + " (LENDER)");
        tx.setNotes(trimmedReason + " | " + chainResult.message());
        if (chainResult.status() == BlockchainStatus.FAILED || chainResult.status() == BlockchainStatus.REVERTED) {
            tx.setFailureReason(chainResult.message());
        }
        transactionRecordRepository.save(tx);

        auditService.recordEvent(
                currentUser.getId(),
                request.decision() == DecisionType.APPROVED ? "LOAN_APPROVED" : "LOAN_REJECTED",
                "LOAN_APPLICATION",
                app.getApplicationReference(),
                Map.of(
                        "decision", request.decision().name(),
                        "reason", trimmedReason,
                        "blockchainStatus", chainResult.status().name()
                )
        );

        return toDto(savedDecision);
    }

    @Transactional(readOnly = true)
    public LoanDtos.LoanDecisionDto getDecision(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = loanApplicationService.resolveLoanWithAccessCheck(idOrRef, currentUser);
        LoanDecision decision = loanDecisionRepository.findByApplicationId(app.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No decision recorded yet for " + app.getApplicationReference(),
                        "DECISION_NOT_FOUND"));
        return toDto(decision);
    }

    private LoanDtos.LoanDecisionDto toDto(LoanDecision decision) {
        return new LoanDtos.LoanDecisionDto(
                decision.getId(),
                decision.getApplication().getApplicationReference(),
                decision.getDecision(),
                decision.getDecisionReason(),
                decision.getDecisionTimestamp(),
                decision.getLender().getId(),
                decision.getLender().getUser().getFullName(),
                decision.getBlockchainTransactionHash(),
                decision.getBlockchainStatus()
        );
    }
}

package com.verilend.smartlending.service;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.entity.LoanApplication;
import com.verilend.smartlending.entity.LoanDisbursement;
import com.verilend.smartlending.entity.Repayment;
import com.verilend.smartlending.entity.TransactionRecord;
import com.verilend.smartlending.enums.*;
import com.verilend.smartlending.exception.BusinessRuleException;
import com.verilend.smartlending.exception.ConflictException;
import com.verilend.smartlending.integration.blockchain.BlockchainIntegrationService;
import com.verilend.smartlending.repository.LoanApplicationRepository;
import com.verilend.smartlending.repository.LoanDisbursementRepository;
import com.verilend.smartlending.repository.RepaymentRepository;
import com.verilend.smartlending.repository.TransactionRecordRepository;
import com.verilend.smartlending.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class DisbursementAndRepaymentService {

    private final LoanApplicationService loanApplicationService;
    private final LoanApplicationRepository loanApplicationRepository;
    private final LoanDisbursementRepository loanDisbursementRepository;
    private final RepaymentRepository repaymentRepository;
    private final TransactionRecordRepository transactionRecordRepository;
    private final BlockchainIntegrationService blockchainIntegrationService;
    private final AuditService auditService;

    public DisbursementAndRepaymentService(
            LoanApplicationService loanApplicationService,
            LoanApplicationRepository loanApplicationRepository,
            LoanDisbursementRepository loanDisbursementRepository,
            RepaymentRepository repaymentRepository,
            TransactionRecordRepository transactionRecordRepository,
            BlockchainIntegrationService blockchainIntegrationService,
            AuditService auditService) {
        this.loanApplicationService = loanApplicationService;
        this.loanApplicationRepository = loanApplicationRepository;
        this.loanDisbursementRepository = loanDisbursementRepository;
        this.repaymentRepository = repaymentRepository;
        this.transactionRecordRepository = transactionRecordRepository;
        this.blockchainIntegrationService = blockchainIntegrationService;
        this.auditService = auditService;
    }

    @Transactional
    public LoanDtos.DisbursementDto initiateDisbursement(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = loanApplicationService.resolveLoanEntity(idOrRef);

        if (loanDisbursementRepository.findByApplicationId(app.getId())
                .filter(d -> d.getDisbursementStatus() == DisbursementStatus.DISBURSED)
                .isPresent()) {
            throw new ConflictException(
                    "Loan " + app.getApplicationReference() + " has already been disbursed.",
                    "ALREADY_DISBURSED"
            );
        }

        if (app.getApplicationStatus() != ApplicationStatus.APPROVED) {
            throw new BusinessRuleException(
                    "Disbursement blocked: application status is " + app.getApplicationStatus()
                            + ". Only APPROVED applications can be disbursed.",
                    "DISBURSEMENT_REQUIRES_APPROVAL"
            );
        }

        BlockchainIntegrationService.BlockchainOperationResult chainResult =
                blockchainIntegrationService.disburseLoan(app.getApplicationReference(), app.getRequestedAmount());

        boolean chainFailed = chainResult.status() == BlockchainStatus.FAILED
                || chainResult.status() == BlockchainStatus.REVERTED;

        LoanDisbursement disbursement = loanDisbursementRepository.findByApplicationId(app.getId())
                .orElseGet(LoanDisbursement::new);
        disbursement.setApplication(app);
        disbursement.setApprovedAmount(app.getRequestedAmount());
        disbursement.setDisbursementStatus(chainFailed
                ? DisbursementStatus.FAILED
                : DisbursementStatus.DISBURSED);
        disbursement.setTransactionHash(chainResult.transactionHash());
        disbursement.setBlockchainStatus(chainResult.status());
        LoanDisbursement saved = loanDisbursementRepository.save(disbursement);

        if (!chainFailed) {
            app.setApplicationStatus(ApplicationStatus.DISBURSED);
            loanApplicationRepository.save(app);
        }

        TransactionRecord tx = new TransactionRecord();
        tx.setApplication(app);
        tx.setTransactionType(TransactionType.DISBURSEMENT);
        tx.setAmount(app.getRequestedAmount());
        tx.setTransactionHash(chainResult.transactionHash());
        tx.setBlockchainStatus(chainResult.status());
        tx.setInitiatedBy(currentUser.getFullName() + " (" + currentUser.getRole().name() + ")");
        tx.setNotes(chainResult.message());
        if (chainFailed) {
            tx.setFailureReason(chainResult.message());
        }
        transactionRecordRepository.save(tx);

        auditService.recordEvent(
                currentUser.getId(),
                chainFailed ? "DISBURSEMENT_FAILED" : "LOAN_DISBURSED",
                "LOAN_DISBURSEMENT",
                app.getApplicationReference(),
                Map.of(
                        "amount", app.getRequestedAmount(),
                        "disbursementStatus", saved.getDisbursementStatus().name(),
                        "blockchainStatus", chainResult.status().name()
                )
        );

        if (chainFailed) {
            throw new BusinessRuleException(
                    "Blockchain disbursement failed: " + chainResult.message(),
                    "BLOCKCHAIN_DISBURSEMENT_FAILED"
            );
        }

        return new LoanDtos.DisbursementDto(
                saved.getId(),
                app.getApplicationReference(),
                saved.getApprovedAmount(),
                saved.getDisbursementStatus(),
                saved.getTransactionHash(),
                saved.getBlockchainStatus(),
                saved.getCreatedAt()
        );
    }

    @Transactional
    public LoanDtos.RepaymentDto recordRepayment(
            String idOrRef,
            LoanDtos.RepaymentRequest request,
            AuthenticatedUser currentUser) {

        LoanApplication app = loanApplicationService.resolveLoanEntity(idOrRef);
        if (app.getApplicationStatus() != ApplicationStatus.DISBURSED
                && app.getApplicationStatus() != ApplicationStatus.ACTIVE) {
            throw new BusinessRuleException(
                    "Repayments can only be recorded for DISBURSED or ACTIVE loans. Current status: "
                            + app.getApplicationStatus(),
                    "LOAN_NOT_DISBURSED"
            );
        }

        BigDecimal amount = request.amount();
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException(
                    "Repayment amount must be greater than zero.",
                    "INVALID_REPAYMENT_AMOUNT"
            );
        }

        BigDecimal totalRepaidBefore = computeTotalConfirmedRepaid(app.getId());
        BigDecimal outstandingBefore = app.getRequestedAmount().subtract(totalRepaidBefore);
        if (outstandingBefore.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException("Loan is already fully repaid.", "LOAN_ALREADY_REPAID");
        }
        if (amount.compareTo(outstandingBefore) > 0) {
            throw new BusinessRuleException(
                    "Repayment amount (" + amount + ") cannot exceed outstanding balance (" + outstandingBefore + ").",
                    "REPAYMENT_EXCEEDS_BALANCE"
            );
        }

        BlockchainIntegrationService.BlockchainOperationResult chainResult =
                blockchainIntegrationService.recordRepayment(app.getApplicationReference(), amount);
        boolean chainFailed = chainResult.status() == BlockchainStatus.FAILED
                || chainResult.status() == BlockchainStatus.REVERTED;

        Repayment repayment = new Repayment();
        repayment.setApplication(app);
        repayment.setAmount(amount);
        repayment.setRepaymentStatus(chainFailed ? RepaymentStatus.FAILED : RepaymentStatus.CONFIRMED);
        repayment.setTransactionHash(chainResult.transactionHash());
        repayment.setBlockchainStatus(chainResult.status());
        repayment.setReferenceNote(request.referenceNote());
        repayment.setRepaymentDate(Instant.now());
        Repayment saved = repaymentRepository.save(repayment);

        if (!chainFailed) {
            BigDecimal outstandingAfter = outstandingBefore.subtract(amount);
            app.setApplicationStatus(outstandingAfter.compareTo(BigDecimal.ZERO) == 0
                    ? ApplicationStatus.REPAID
                    : ApplicationStatus.ACTIVE);
            loanApplicationRepository.save(app);
        }

        TransactionRecord tx = new TransactionRecord();
        tx.setApplication(app);
        tx.setTransactionType(TransactionType.REPAYMENT);
        tx.setAmount(amount);
        tx.setTransactionHash(chainResult.transactionHash());
        tx.setBlockchainStatus(chainResult.status());
        tx.setInitiatedBy(currentUser.getFullName() + " (" + currentUser.getRole().name() + ")");
        tx.setNotes((request.referenceNote() != null ? request.referenceNote() + " | " : "") + chainResult.message());
        if (chainFailed) {
            tx.setFailureReason(chainResult.message());
        }
        transactionRecordRepository.save(tx);

        auditService.recordEvent(
                currentUser.getId(),
                chainFailed ? "REPAYMENT_FAILED" : "REPAYMENT_RECORDED",
                "REPAYMENT",
                app.getApplicationReference(),
                Map.of(
                        "amount", amount,
                        "repaymentStatus", saved.getRepaymentStatus().name(),
                        "blockchainStatus", chainResult.status().name()
                )
        );

        if (chainFailed) {
            throw new BusinessRuleException(
                    "Blockchain repayment transaction failed: " + chainResult.message(),
                    "BLOCKCHAIN_REPAYMENT_FAILED"
            );
        }

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<LoanDtos.RepaymentDto> getRepayments(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = loanApplicationService.resolveLoanWithAccessCheck(idOrRef, currentUser);
        return repaymentRepository.findAllByApplicationIdOrderByRepaymentDateDesc(app.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public LoanDtos.RepaymentSummaryDto getRepaymentSummary(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = loanApplicationService.resolveLoanWithAccessCheck(idOrRef, currentUser);
        List<LoanDtos.RepaymentDto> list = repaymentRepository
                .findAllByApplicationIdOrderByRepaymentDateDesc(app.getId())
                .stream()
                .map(this::toDto)
                .toList();

        BigDecimal totalRepaid = computeTotalConfirmedRepaid(app.getId());
        BigDecimal outstanding = app.getRequestedAmount().subtract(totalRepaid).max(BigDecimal.ZERO);

        return new LoanDtos.RepaymentSummaryDto(
                app.getApplicationReference(),
                app.getBorrower().getUser().getFullName(),
                app.getRequestedAmount(),
                totalRepaid,
                outstanding,
                app.getApplicationStatus(),
                list
        );
    }

    private BigDecimal computeTotalConfirmedRepaid(Long applicationId) {
        return repaymentRepository.findAllByApplicationIdOrderByRepaymentDateDesc(applicationId)
                .stream()
                .filter(r -> r.getRepaymentStatus() == RepaymentStatus.CONFIRMED)
                .map(Repayment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private LoanDtos.RepaymentDto toDto(Repayment r) {
        return new LoanDtos.RepaymentDto(
                r.getId(),
                r.getApplication().getApplicationReference(),
                r.getAmount(),
                r.getRepaymentStatus(),
                r.getTransactionHash(),
                r.getBlockchainStatus(),
                r.getReferenceNote(),
                r.getRepaymentDate()
        );
    }
}

package com.verilend.smartlending.service;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.entity.*;
import com.verilend.smartlending.enums.ApplicationStatus;
import com.verilend.smartlending.enums.RiskCategory;
import com.verilend.smartlending.enums.UserRole;
import com.verilend.smartlending.exception.ForbiddenOperationException;
import com.verilend.smartlending.exception.ResourceNotFoundException;
import com.verilend.smartlending.integration.identity.IdentityVerificationService;
import com.verilend.smartlending.repository.*;
import com.verilend.smartlending.security.AuthenticatedUser;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class LoanApplicationService {

    private final LoanApplicationRepository loanApplicationRepository;
    private final BorrowerProfileRepository borrowerProfileRepository;
    private final RiskAssessmentRepository riskAssessmentRepository;
    private final LoanDecisionRepository loanDecisionRepository;
    private final LoanDisbursementRepository loanDisbursementRepository;
    private final LoanDocumentRepository loanDocumentRepository;
    private final AuditService auditService;

    public LoanApplicationService(
            LoanApplicationRepository loanApplicationRepository,
            BorrowerProfileRepository borrowerProfileRepository,
            RiskAssessmentRepository riskAssessmentRepository,
            LoanDecisionRepository loanDecisionRepository,
            LoanDisbursementRepository loanDisbursementRepository,
            LoanDocumentRepository loanDocumentRepository,
            AuditService auditService) {
        this.loanApplicationRepository = loanApplicationRepository;
        this.borrowerProfileRepository = borrowerProfileRepository;
        this.riskAssessmentRepository = riskAssessmentRepository;
        this.loanDecisionRepository = loanDecisionRepository;
        this.loanDisbursementRepository = loanDisbursementRepository;
        this.loanDocumentRepository = loanDocumentRepository;
        this.auditService = auditService;
    }

    @Transactional
    public LoanDtos.LoanApplicationDto createApplication(
            AuthenticatedUser currentUser,
            LoanDtos.CreateLoanRequest request) {

        if (currentUser.getRole() != UserRole.BORROWER) {
            throw new ForbiddenOperationException(
                    "Only borrowers can submit loan applications.", "ROLE_FORBIDDEN");
        }

        BorrowerProfile borrower = borrowerProfileRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Borrower profile not found.", "BORROWER_PROFILE_NOT_FOUND"));

        if (request.monthlyIncome() != null) {
            borrower.setMonthlyIncome(request.monthlyIncome());
        }
        if (request.pastLoansCompleted() != null) {
            borrower.setPastLoansCompleted(request.pastLoansCompleted());
        }
        borrowerProfileRepository.save(borrower);

        LoanApplication app = new LoanApplication();
        app.setApplicationReference("APP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        app.setBorrower(borrower);
        app.setRequestedAmount(request.requestedAmount());
        app.setTenureMonths(request.tenureMonths());
        app.setProposedInterestRate(request.proposedInterestRate() != null
                ? request.proposedInterestRate() : new BigDecimal("9.500"));
        app.setLoanPurpose(request.loanPurpose().trim());
        app.setApplicationStatus(ApplicationStatus.PENDING);

        LoanApplication saved = loanApplicationRepository.save(app);

        auditService.recordEvent(
                currentUser.getId(),
                "LOAN_APPLICATION_CREATED",
                "LOAN_APPLICATION",
                saved.getApplicationReference(),
                Map.of(
                        "requestedAmount", saved.getRequestedAmount(),
                        "tenureMonths", saved.getTenureMonths(),
                        "purpose", saved.getLoanPurpose()
                )
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public LoanDtos.PagedResponse<LoanDtos.LoanApplicationDto> getAllApplications(
            ApplicationStatus status,
            RiskCategory riskCategory,
            String search,
            Pageable pageable) {

        Specification<LoanApplication> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("applicationStatus"), status));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                var borrowerJoin = root.join("borrower", JoinType.INNER);
                var userJoin = borrowerJoin.join("user", JoinType.INNER);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("applicationReference")), pattern),
                        cb.like(cb.lower(userJoin.get("fullName")), pattern),
                        cb.like(cb.lower(root.get("loanPurpose")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<LoanApplication> page = loanApplicationRepository.findAll(spec, pageable);
        List<LoanDtos.LoanApplicationDto> mapped = page.getContent().stream()
                .map(this::toDto)
                .filter(dto -> riskCategory == null || dto.aiRiskCategory() == riskCategory)
                .toList();

        return new LoanDtos.PagedResponse<>(
                mapped,
                page.getNumber(),
                page.getSize(),
                riskCategory == null ? page.getTotalElements() : mapped.size(),
                riskCategory == null ? page.getTotalPages() : 1
        );
    }

    @Transactional(readOnly = true)
    public LoanDtos.PagedResponse<LoanDtos.LoanApplicationDto> getMyApplications(
            AuthenticatedUser currentUser,
            Pageable pageable) {

        BorrowerProfile borrower = borrowerProfileRepository.findByUserId(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Borrower profile not found.", "BORROWER_PROFILE_NOT_FOUND"));

        Page<LoanApplication> page = loanApplicationRepository.findAllByBorrowerId(borrower.getId(), pageable);
        List<LoanDtos.LoanApplicationDto> items = page.getContent().stream().map(this::toDto).toList();
        return new LoanDtos.PagedResponse<>(
                items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public LoanDtos.LoanApplicationDto getApplication(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = resolveLoanWithAccessCheck(idOrRef, currentUser);
        return toDto(app);
    }

    @Transactional(readOnly = true)
    public LoanDtos.BorrowerDetailDto getBorrowerDetails(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = resolveLoanWithAccessCheck(idOrRef, currentUser);
        BorrowerProfile bp = app.getBorrower();
        User u = bp.getUser();

        List<LoanDtos.DocumentDto> docs = loanDocumentRepository
                .findAllByApplicationIdOrderByUploadedAtDesc(app.getId())
                .stream()
                .map(doc -> new LoanDtos.DocumentDto(
                        doc.getId(),
                        app.getId(),
                        app.getApplicationReference(),
                        doc.getDocumentType(),
                        doc.getIpfsCid(),
                        doc.getOriginalFilename(),
                        doc.getContentType(),
                        doc.getFileSizeBytes(),
                        doc.isPlaceholderCid(),
                        doc.getVerificationStatus(),
                        doc.getUploadedAt()
                ))
                .toList();

        return new LoanDtos.BorrowerDetailDto(
                bp.getId(),
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                bp.getSyntheticPhone(),
                bp.getLocation(),
                bp.getEmploymentType(),
                bp.getEmployerName(),
                bp.getJobTitle(),
                bp.getEmploymentLength(),
                bp.getMonthlyIncome(),
                bp.getExistingDebt(),
                bp.getCreditHistoryMonths(),
                bp.getPastLoansCompleted(),
                bp.getIdentityVerificationStatus(),
                IdentityVerificationService.DEMO_DISCLAIMER,
                docs
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLoanStatus(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = resolveLoanWithAccessCheck(idOrRef, currentUser);
        return Map.of(
                "applicationReference", app.getApplicationReference(),
                "status", app.getApplicationStatus(),
                "updatedAt", app.getUpdatedAt()
        );
    }

    public LoanApplication resolveLoanEntity(String idOrRef) {
        if (idOrRef != null && idOrRef.chars().allMatch(Character::isDigit)) {
            return loanApplicationRepository.findById(Long.parseLong(idOrRef))
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Loan application not found: " + idOrRef, "LOAN_NOT_FOUND"));
        }
        return loanApplicationRepository.findByApplicationReference(idOrRef)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Loan application not found: " + idOrRef, "LOAN_NOT_FOUND"));
    }

    public LoanApplication resolveLoanWithAccessCheck(String idOrRef, AuthenticatedUser currentUser) {
        LoanApplication app = resolveLoanEntity(idOrRef);
        if (currentUser.getRole() == UserRole.BORROWER) {
            Long ownerUserId = app.getBorrower().getUser().getId();
            if (!ownerUserId.equals(currentUser.getId())) {
                throw new ForbiddenOperationException(
                        "Access denied: borrowers cannot access another borrower's loan records.",
                        "BORROWER_OWNERSHIP_VIOLATION"
                );
            }
        }
        return app;
    }

    public LoanDtos.LoanApplicationDto toDto(LoanApplication app) {
        RiskAssessment risk = riskAssessmentRepository.findByApplicationId(app.getId()).orElse(null);
        LoanDecision decision = loanDecisionRepository.findByApplicationId(app.getId()).orElse(null);
        LoanDisbursement disb = loanDisbursementRepository.findByApplicationId(app.getId()).orElse(null);

        LoanDtos.LoanDecisionDto decisionDto = decision == null ? null : new LoanDtos.LoanDecisionDto(
                decision.getId(),
                app.getApplicationReference(),
                decision.getDecision(),
                decision.getDecisionReason(),
                decision.getDecisionTimestamp(),
                decision.getLender().getId(),
                decision.getLender().getUser().getFullName(),
                decision.getBlockchainTransactionHash(),
                decision.getBlockchainStatus()
        );

        LoanDtos.DisbursementDto disbDto = disb == null ? null : new LoanDtos.DisbursementDto(
                disb.getId(),
                app.getApplicationReference(),
                disb.getApprovedAmount(),
                disb.getDisbursementStatus(),
                disb.getTransactionHash(),
                disb.getBlockchainStatus(),
                disb.getCreatedAt()
        );

        return new LoanDtos.LoanApplicationDto(
                app.getId(),
                app.getApplicationReference(),
                app.getBorrower().getId(),
                app.getBorrower().getUser().getFullName(),
                app.getRequestedAmount(),
                app.getTenureMonths(),
                app.getProposedInterestRate(),
                app.getLoanPurpose(),
                app.getApplicationStatus(),
                risk != null ? risk.getRiskCategory() : null,
                risk != null ? risk.getRiskScore() : null,
                decisionDto,
                disbDto,
                app.getCreatedAt(),
                app.getUpdatedAt()
        );
    }
}

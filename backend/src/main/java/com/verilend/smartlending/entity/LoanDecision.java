package com.verilend.smartlending.entity;

import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.enums.DecisionType;
import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "loan_decisions")
public class LoanDecision {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private LoanApplication application;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lender_id", nullable = false)
    private LenderProfile lender;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private DecisionType decision;

    @Column(name = "decision_reason", nullable = false, columnDefinition = "TEXT")
    private String decisionReason;

    @Column(name = "decision_timestamp", nullable = false)
    private Instant decisionTimestamp;

    @Column(name = "blockchain_transaction_hash", length = 120)
    private String blockchainTransactionHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "blockchain_status", nullable = false, length = 32)
    private BlockchainStatus blockchainStatus = BlockchainStatus.NOT_CONFIGURED;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LoanApplication getApplication() { return application; }
    public void setApplication(LoanApplication application) { this.application = application; }

    public LenderProfile getLender() { return lender; }
    public void setLender(LenderProfile lender) { this.lender = lender; }

    public DecisionType getDecision() { return decision; }
    public void setDecision(DecisionType decision) { this.decision = decision; }

    public String getDecisionReason() { return decisionReason; }
    public void setDecisionReason(String decisionReason) { this.decisionReason = decisionReason; }

    public Instant getDecisionTimestamp() { return decisionTimestamp; }
    public void setDecisionTimestamp(Instant decisionTimestamp) { this.decisionTimestamp = decisionTimestamp; }

    public String getBlockchainTransactionHash() { return blockchainTransactionHash; }
    public void setBlockchainTransactionHash(String blockchainTransactionHash) {
        this.blockchainTransactionHash = blockchainTransactionHash;
    }

    public BlockchainStatus getBlockchainStatus() { return blockchainStatus; }
    public void setBlockchainStatus(BlockchainStatus blockchainStatus) {
        this.blockchainStatus = blockchainStatus;
    }
}

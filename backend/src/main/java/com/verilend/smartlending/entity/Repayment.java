package com.verilend.smartlending.entity;

import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.enums.RepaymentStatus;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "repayments")
public class Repayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private LoanApplication application;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "repayment_status", nullable = false, length = 32)
    private RepaymentStatus repaymentStatus;

    @Column(name = "transaction_hash", length = 120)
    private String transactionHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "blockchain_status", nullable = false, length = 32)
    private BlockchainStatus blockchainStatus = BlockchainStatus.NOT_CONFIGURED;

    @Column(name = "reference_note")
    private String referenceNote;

    @Column(name = "repayment_date", nullable = false)
    private Instant repaymentDate;

    @PrePersist
    void onCreate() {
        if (this.repaymentDate == null) {
            this.repaymentDate = Instant.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LoanApplication getApplication() { return application; }
    public void setApplication(LoanApplication application) { this.application = application; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public RepaymentStatus getRepaymentStatus() { return repaymentStatus; }
    public void setRepaymentStatus(RepaymentStatus repaymentStatus) {
        this.repaymentStatus = repaymentStatus;
    }

    public String getTransactionHash() { return transactionHash; }
    public void setTransactionHash(String transactionHash) { this.transactionHash = transactionHash; }

    public BlockchainStatus getBlockchainStatus() { return blockchainStatus; }
    public void setBlockchainStatus(BlockchainStatus blockchainStatus) {
        this.blockchainStatus = blockchainStatus;
    }

    public String getReferenceNote() { return referenceNote; }
    public void setReferenceNote(String referenceNote) { this.referenceNote = referenceNote; }

    public Instant getRepaymentDate() { return repaymentDate; }
    public void setRepaymentDate(Instant repaymentDate) { this.repaymentDate = repaymentDate; }
}

package com.verilend.smartlending.entity;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "lender_profiles")
public class LenderProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "institution_name", nullable = false, length = 180)
    private String institutionName;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(name = "wallet_address_reference", length = 120)
    private String walletAddressReference;

    @Column(name = "bank_code", length = 64)
    private String bankCode;

    @Column(name = "bank_verified", nullable = false)
    private boolean bankVerified = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getWalletAddressReference() { return walletAddressReference; }
    public void setWalletAddressReference(String walletAddressReference) {
        this.walletAddressReference = walletAddressReference;
    }

    public String getBankCode() { return bankCode; }
    public void setBankCode(String bankCode) { this.bankCode = bankCode; }

    public boolean isBankVerified() { return bankVerified; }
    public void setBankVerified(boolean bankVerified) { this.bankVerified = bankVerified; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

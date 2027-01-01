package com.verilend.smartlending.entity;

import com.verilend.smartlending.enums.IdentityVerificationStatus;
import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "identity_verifications")
public class IdentityVerification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 32)
    private IdentityVerificationStatus verificationStatus;

    @Column(name = "verification_method", nullable = false, length = 64)
    private String verificationMethod;

    @Column(name = "credential_reference", nullable = false, length = 190)
    private String credentialReference;

    @Column(name = "signature_payload", columnDefinition = "TEXT")
    private String signaturePayload;

    @Column(name = "is_demo_verification", nullable = false)
    private boolean demoVerification = true;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public IdentityVerificationStatus getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(IdentityVerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public String getVerificationMethod() { return verificationMethod; }
    public void setVerificationMethod(String verificationMethod) {
        this.verificationMethod = verificationMethod;
    }

    public String getCredentialReference() { return credentialReference; }
    public void setCredentialReference(String credentialReference) {
        this.credentialReference = credentialReference;
    }

    public String getSignaturePayload() { return signaturePayload; }
    public void setSignaturePayload(String signaturePayload) { this.signaturePayload = signaturePayload; }

    public boolean isDemoVerification() { return demoVerification; }
    public void setDemoVerification(boolean demoVerification) { this.demoVerification = demoVerification; }

    public Instant getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }
}

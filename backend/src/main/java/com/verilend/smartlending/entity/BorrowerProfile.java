package com.verilend.smartlending.entity;

import com.verilend.smartlending.enums.EmploymentType;
import com.verilend.smartlending.enums.IdentityVerificationStatus;
import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "borrower_profiles")
public class BorrowerProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "employment_type", nullable = false, length = 40)
    private EmploymentType employmentType = EmploymentType.FULL_TIME;

    @Column(name = "employer_name", nullable = false, length = 160)
    private String employerName;

    @Column(name = "job_title", nullable = false, length = 140)
    private String jobTitle;

    @Column(name = "monthly_income", nullable = false, precision = 19, scale = 4)
    private BigDecimal monthlyIncome;

    @Column(name = "employment_length", nullable = false)
    private Integer employmentLength;

    @Column(name = "existing_debt", nullable = false, precision = 19, scale = 4)
    private BigDecimal existingDebt = BigDecimal.ZERO;

    @Column(name = "credit_history_months", nullable = false)
    private Integer creditHistoryMonths = 24;

    @Column(name = "past_loans_completed", nullable = false)
    private Integer pastLoansCompleted = 0;

    @Column(name = "synthetic_phone", length = 40)
    private String syntheticPhone;

    @Column(length = 120)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "identity_verification_status", nullable = false, length = 32)
    private IdentityVerificationStatus identityVerificationStatus = IdentityVerificationStatus.UNVERIFIED;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public EmploymentType getEmploymentType() { return employmentType; }
    public void setEmploymentType(EmploymentType employmentType) { this.employmentType = employmentType; }

    public String getEmployerName() { return employerName; }
    public void setEmployerName(String employerName) { this.employerName = employerName; }

    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }

    public BigDecimal getMonthlyIncome() { return monthlyIncome; }
    public void setMonthlyIncome(BigDecimal monthlyIncome) { this.monthlyIncome = monthlyIncome; }

    public Integer getEmploymentLength() { return employmentLength; }
    public void setEmploymentLength(Integer employmentLength) { this.employmentLength = employmentLength; }

    public BigDecimal getExistingDebt() { return existingDebt; }
    public void setExistingDebt(BigDecimal existingDebt) { this.existingDebt = existingDebt; }

    public Integer getCreditHistoryMonths() { return creditHistoryMonths; }
    public void setCreditHistoryMonths(Integer creditHistoryMonths) { this.creditHistoryMonths = creditHistoryMonths; }

    public Integer getPastLoansCompleted() { return pastLoansCompleted; }
    public void setPastLoansCompleted(Integer pastLoansCompleted) { this.pastLoansCompleted = pastLoansCompleted; }

    public String getSyntheticPhone() { return syntheticPhone; }
    public void setSyntheticPhone(String syntheticPhone) { this.syntheticPhone = syntheticPhone; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public IdentityVerificationStatus getIdentityVerificationStatus() { return identityVerificationStatus; }
    public void setIdentityVerificationStatus(IdentityVerificationStatus status) {
        this.identityVerificationStatus = status;
    }
}

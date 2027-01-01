package com.verilend.smartlending.entity;

import com.verilend.smartlending.enums.RiskCategory;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "risk_assessments")
public class RiskAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private LoanApplication application;

    @Column(name = "model_version", nullable = false, length = 80)
    private String modelVersion;

    @Column(name = "risk_score", nullable = false, precision = 10, scale = 4)
    private BigDecimal riskScore;

    @Enumerated(EnumType.STRING)
    @Column(name = "risk_category", nullable = false, length = 24)
    private RiskCategory riskCategory;

    @Column(name = "prediction_summary", nullable = false, columnDefinition = "TEXT")
    private String predictionSummary;

    @Column(name = "shap_explanation_json", nullable = false, columnDefinition = "TEXT")
    private String shapExplanationJson;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LoanApplication getApplication() { return application; }
    public void setApplication(LoanApplication application) { this.application = application; }

    public String getModelVersion() { return modelVersion; }
    public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }

    public BigDecimal getRiskScore() { return riskScore; }
    public void setRiskScore(BigDecimal riskScore) { this.riskScore = riskScore; }

    public RiskCategory getRiskCategory() { return riskCategory; }
    public void setRiskCategory(RiskCategory riskCategory) { this.riskCategory = riskCategory; }

    public String getPredictionSummary() { return predictionSummary; }
    public void setPredictionSummary(String predictionSummary) { this.predictionSummary = predictionSummary; }

    public String getShapExplanationJson() { return shapExplanationJson; }
    public void setShapExplanationJson(String shapExplanationJson) {
        this.shapExplanationJson = shapExplanationJson;
    }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

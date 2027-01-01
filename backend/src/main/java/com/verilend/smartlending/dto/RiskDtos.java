package com.verilend.smartlending.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.verilend.smartlending.enums.RiskCategory;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class RiskDtos {
    private RiskDtos() {}

    public record ShapFeatureDto(
            @JsonProperty("feature_name") String featureName,
            @JsonProperty("feature_value") Object featureValue,
            @JsonProperty("shap_value") BigDecimal shapValue,
            @JsonProperty("impact") String impact
    ) {}

    public record MlPredictRequest(
            @JsonProperty("reference_id") String referenceId,
            @JsonProperty("top_n") Integer topN,
            @JsonProperty("features") Map<String, Object> features
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record FlaskShapContribution(
            @JsonProperty("feature") String feature,
            @JsonProperty("feature_value") Object featureValue,
            @JsonProperty("feature_value_label") String featureValueLabel,
            @JsonProperty("shap_value") BigDecimal shapValue,
            @JsonProperty("direction") String direction
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record FlaskShapExplanation(
            @JsonProperty("method") String method,
            @JsonProperty("base_value") BigDecimal baseValue,
            @JsonProperty("reconstructed_probability") BigDecimal reconstructedProbability,
            @JsonProperty("contributions") List<FlaskShapContribution> contributions,
            @JsonProperty("note") String note
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record FlaskExplainRiskResponse(
            @JsonProperty("reference_id") String referenceId,
            @JsonProperty("model_name") String modelName,
            @JsonProperty("model_version") String modelVersion,
            @JsonProperty("predicted_class") String predictedClass,
            @JsonProperty("predicted_class_code") Integer predictedClassCode,
            @JsonProperty("bad_credit_probability") BigDecimal badCreditProbability,
            @JsonProperty("risk_score") BigDecimal riskScore,
            @JsonProperty("risk_category") String riskCategory,
            @JsonProperty("input_warnings") List<String> inputWarnings,
            @JsonProperty("explanation") FlaskShapExplanation explanation,
            @JsonProperty("disclaimer") String disclaimer
    ) {}

    public record MlPredictResponse(
            @JsonProperty("application_id") String applicationId,
            @JsonProperty("model_version") String modelVersion,
            @JsonProperty("risk_score") BigDecimal riskScore,
            @JsonProperty("risk_category") RiskCategory riskCategory,
            @JsonProperty("prediction_summary") String predictionSummary,
            @JsonProperty("shap_explanation") List<ShapFeatureDto> shapExplanation
    ) {}

    public record RiskAssessmentDto(
            Long id,
            String applicationReference,
            String modelVersion,
            BigDecimal riskScore,
            RiskCategory riskCategory,
            String predictionSummary,
            List<ShapFeatureDto> shapExplanation,
            Instant createdAt
    ) {}
}

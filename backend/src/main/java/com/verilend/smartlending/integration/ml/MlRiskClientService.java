package com.verilend.smartlending.integration.ml;

import com.verilend.smartlending.dto.RiskDtos;
import com.verilend.smartlending.enums.RiskCategory;
import com.verilend.smartlending.exception.ExternalServiceUnavailableException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.List;

/**
 * HTTP Client adapter for the external Python AI/ML Credit Risk & SHAP Service (credit_risk_ml).
 *
 * Calls POST /explain-risk on the Flask ML server and maps its prediction + SHAP contributions.
 * Never fabricates or silently substitutes predictions when the ML service is unavailable.
 */
@Service
public class MlRiskClientService {

    private final WebClient webClient;
    private final String mlBaseUrl;
    private final long timeoutMs;

    public MlRiskClientService(
            WebClient.Builder webClientBuilder,
            @Value("${app.ml.base-url:http://127.0.0.1:5000}") String mlBaseUrl,
            @Value("${app.ml.timeout-ms:15000}") long timeoutMs) {
        this.mlBaseUrl = mlBaseUrl;
        this.timeoutMs = timeoutMs;
        this.webClient = webClientBuilder.baseUrl(mlBaseUrl).build();
    }

    public RiskDtos.MlPredictResponse requestPrediction(RiskDtos.MlPredictRequest request) {
        try {
            RiskDtos.FlaskExplainRiskResponse raw = webClient.post()
                    .uri("/explain-risk")
                    .contentType(MediaType.APPLICATION_JSON)
                    .bodyValue(request)
                    .retrieve()
                    .bodyToMono(RiskDtos.FlaskExplainRiskResponse.class)
                    .block(Duration.ofMillis(timeoutMs));

            validateResponse(raw);
            return mapFlaskResponse(raw);
        } catch (ExternalServiceUnavailableException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ExternalServiceUnavailableException(
                    "Python ML credit-risk service at " + mlBaseUrl + " is unavailable: " + ex.getMessage(),
                    "ML_SERVICE_UNAVAILABLE",
                    ex
            );
        }
    }

    private void validateResponse(RiskDtos.FlaskExplainRiskResponse response) {
        if (response == null
                || response.modelVersion() == null
                || response.badCreditProbability() == null
                || response.riskCategory() == null
                || response.explanation() == null
                || response.explanation().contributions() == null) {
            throw new ExternalServiceUnavailableException(
                    "ML service returned an incomplete or invalid prediction response.",
                    "ML_INVALID_RESPONSE"
            );
        }
    }

    private RiskDtos.MlPredictResponse mapFlaskResponse(RiskDtos.FlaskExplainRiskResponse raw) {
        RiskCategory category = switch (raw.riskCategory().trim().toUpperCase()) {
            case "LOW" -> RiskCategory.LOW;
            case "MEDIUM" -> RiskCategory.MEDIUM;
            case "HIGH" -> RiskCategory.HIGH;
            default -> throw new ExternalServiceUnavailableException(
                    "ML service returned unsupported risk_category: " + raw.riskCategory(),
                    "ML_INVALID_RESPONSE"
            );
        };

        List<RiskDtos.ShapFeatureDto> shapFeatures = raw.explanation().contributions().stream()
                .map(c -> new RiskDtos.ShapFeatureDto(
                        c.feature(),
                        c.featureValueLabel() != null ? c.featureValueLabel() : c.featureValue(),
                        c.shapValue() != null ? c.shapValue() : BigDecimal.ZERO,
                        "increases_bad_credit_risk".equalsIgnoreCase(c.direction())
                                ? "INCREASES_RISK"
                                : "DECREASES_RISK"
                ))
                .toList();

        BigDecimal probPct = raw.badCreditProbability()
                .multiply(BigDecimal.valueOf(100))
                .setScale(1, RoundingMode.HALF_UP);
        StringBuilder summary = new StringBuilder();
        summary.append("Predicted class: ").append(raw.predictedClass())
                .append(" (bad-credit score ").append(probPct).append("%). ");
        if (raw.inputWarnings() != null && !raw.inputWarnings().isEmpty()) {
            summary.append("Warnings: ").append(String.join(" ", raw.inputWarnings())).append(" ");
        }
        if (raw.disclaimer() != null && !raw.disclaimer().isBlank()) {
            summary.append(raw.disclaimer());
        }

        String modelVer = (raw.modelName() != null ? raw.modelName() + " v" : "v") + raw.modelVersion();

        return new RiskDtos.MlPredictResponse(
                raw.referenceId(),
                modelVer,
                raw.badCreditProbability(),
                category,
                summary.toString().trim(),
                shapFeatures
        );
    }

    public String getConfiguredUrl() {
        return mlBaseUrl;
    }
}

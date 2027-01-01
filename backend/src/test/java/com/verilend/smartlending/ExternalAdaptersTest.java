package com.verilend.smartlending;

import com.verilend.smartlending.dto.RiskDtos;
import com.verilend.smartlending.enums.RiskCategory;
import com.verilend.smartlending.exception.ExternalServiceUnavailableException;
import com.verilend.smartlending.integration.ipfs.IpfsStorageService;
import com.verilend.smartlending.integration.ml.MlRiskClientService;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.reactive.function.client.WebClient;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ExternalAdaptersTest {

    private MockWebServer mockServer;

    @BeforeEach
    void setUp() throws Exception {
        mockServer = new MockWebServer();
        mockServer.start();
    }

    @AfterEach
    void tearDown() throws Exception {
        mockServer.shutdown();
    }

    @Test
    void mlClientParsesValidCreditRiskMlExplainRiskResponse() {
        mockServer.enqueue(new MockResponse()
                .setHeader("Content-Type", "application/json")
                .setBody("""
                        {
                          "predicted_class": "good_credit",
                          "predicted_class_code": 0,
                          "bad_credit_probability": 0.1840,
                          "risk_score": 18.4,
                          "risk_category": "Low",
                          "reference_id": "APP-1001",
                          "model_name": "random_forest",
                          "model_version": "1.0.0",
                          "ignored_fields": [],
                          "input_warnings": [],
                          "explanation": {
                            "base_value": 0.3852,
                            "reconstructed_probability": 0.1840,
                            "contributions": [
                              {
                                "feature": "checking_status",
                                "feature_value": "A13",
                                "feature_value_label": ">= 200 DM / salary assignment",
                                "shap_value": -0.0520,
                                "direction": "decreases_bad_credit_risk"
                              }
                            ]
                          },
                          "disclaimer": "Decision-support output only."
                        }
                        """));

        MlRiskClientService client = new MlRiskClientService(
                WebClient.builder(),
                mockServer.url("/").toString(),
                3000
        );

        RiskDtos.MlPredictResponse response = client.requestPrediction(
                new RiskDtos.MlPredictRequest("APP-1001", 5, Map.of("duration_months", 24))
        );

        assertThat(response.modelVersion()).isEqualTo("random_forest v1.0.0");
        assertThat(response.riskCategory()).isEqualTo(RiskCategory.LOW);
        assertThat(response.riskScore()).isEqualByComparingTo(new BigDecimal("0.1840"));
        assertThat(response.shapExplanation()).hasSize(1);
        assertThat(response.shapExplanation().get(0).impact()).isEqualTo("DECREASES_RISK");
    }

    @Test
    void mlClientRejectsIncompleteOrUnavailableResponse() throws Exception {
        mockServer.enqueue(new MockResponse()
                .setHeader("Content-Type", "application/json")
                .setBody("{\"reference_id\":\"APP-1001\"}"));

        MlRiskClientService client = new MlRiskClientService(
                WebClient.builder(),
                mockServer.url("/").toString(),
                2000
        );

        assertThatThrownBy(() -> client.requestPrediction(
                new RiskDtos.MlPredictRequest("APP-1001", 5, Map.of())))
                .isInstanceOf(ExternalServiceUnavailableException.class)
                .hasMessageContaining("incomplete");

        mockServer.shutdown();
        assertThatThrownBy(() -> client.requestPrediction(
                new RiskDtos.MlPredictRequest("APP-1001", 5, Map.of())))
                .isInstanceOf(ExternalServiceUnavailableException.class)
                .hasMessageContaining("unavailable");
    }

    @Test
    void ipfsClientUploadsAndRetrievesContentByCid() {
        mockServer.enqueue(new MockResponse()
                .setHeader("Content-Type", "application/json")
                .setBody("""
                        {"Name":"synthetic-income.pdf","Hash":"QmTestCid1234567890","Size":"42"}
                        """));
        mockServer.enqueue(new MockResponse()
                .setBody("SYNTHETIC_PDF_BYTES"));

        IpfsStorageService ipfs = new IpfsStorageService(
                WebClient.builder(),
                mockServer.url("/").toString(),
                3000
        );

        String cid = ipfs.uploadFile("synthetic-income.pdf", "SYNTHETIC_PDF_BYTES".getBytes());
        assertThat(cid).isEqualTo("QmTestCid1234567890");

        byte[] downloaded = ipfs.retrieveFile(cid);
        assertThat(new String(downloaded)).isEqualTo("SYNTHETIC_PDF_BYTES");
    }

    @Test
    void ipfsClientThrowsWhenNodeIsDown() throws Exception {
        mockServer.shutdown();
        IpfsStorageService ipfs = new IpfsStorageService(
                WebClient.builder(),
                mockServer.url("/").toString(),
                1000
        );

        assertThatThrownBy(() -> ipfs.uploadFile("doc.pdf", "abc".getBytes()))
                .isInstanceOf(ExternalServiceUnavailableException.class)
                .hasMessageContaining("unavailable");
    }
}

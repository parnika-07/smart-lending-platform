package com.verilend.smartlending;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.dto.RiskDtos;
import com.verilend.smartlending.entity.AuditEvent;
import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.enums.EmploymentType;
import com.verilend.smartlending.enums.RiskCategory;
import com.verilend.smartlending.enums.UserRole;
import com.verilend.smartlending.exception.ExternalServiceUnavailableException;
import com.verilend.smartlending.integration.blockchain.BlockchainIntegrationService;
import com.verilend.smartlending.integration.ipfs.IpfsStorageService;
import com.verilend.smartlending.integration.ml.MlRiskClientService;
import com.verilend.smartlending.repository.AuditEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class LoanLifecycleAndWorkflowTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @MockitoBean
    private MlRiskClientService mlRiskClientService;

    @MockitoBean
    private IpfsStorageService ipfsStorageService;

    @MockitoBean
    private BlockchainIntegrationService blockchainIntegrationService;

    @Test
    void fullEndToEndWorkflowAndFailureGuards() throws Exception {
        // 1 & 2. Register & authenticate primary borrower, secondary borrower, lender, and auditor
        String borrowerToken = registerUser("borrower.e2e@example.org", UserRole.BORROWER, null);
        String otherBorrowerToken = registerUser("other.borrower@example.org", UserRole.BORROWER, null);
        String lenderToken = registerUser("lender.e2e@hdfcbank.com", UserRole.LENDER, "RBI-HDFC-001");
        String auditorToken = registerUser("auditor.e2e@example.org", UserRole.AUDITOR, null);

        // 3. Complete demo identity verification
        mockMvc.perform(post("/api/auth/identity/verify")
                        .header("Authorization", "Bearer " + borrowerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "verificationMethod": "DEMO_ZK_ATTESTATION",
                                  "credentialReference": "SYNTH-CRED-E2E-1"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("DEMO_VERIFIED"));

        // Invalid loan amounts & tenures are rejected
        mockMvc.perform(post("/api/loans")
                        .header("Authorization", "Bearer " + borrowerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "requestedAmount": 100,
                                  "tenureMonths": 1,
                                  "loanPurpose": "Invalid"
                                }
                                """))
                .andExpect(status().isBadRequest());

        // 4 & 5. Submit valid loan application
        MvcResult createRes = mockMvc.perform(post("/api/loans")
                        .header("Authorization", "Bearer " + borrowerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "requestedAmount": 25000.00,
                                  "tenureMonths": 24,
                                  "proposedInterestRate": 8.50,
                                  "loanPurpose": "Equipment Upgrade"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.applicationStatus").value("PENDING"))
                .andReturn();

        JsonNode loanNode = objectMapper.readTree(createRes.getResponse().getContentAsString()).path("data");
        String appRef = loanNode.path("applicationReference").asText();

        // Failure guard: Other borrower cannot access this loan
        mockMvc.perform(get("/api/loans/" + appRef)
                        .header("Authorization", "Bearer " + otherBorrowerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BORROWER_OWNERSHIP_VIOLATION"));

        // 6 & 7. Upload synthetic document to IPFS and store CID
        when(ipfsStorageService.uploadFile(anyString(), any(byte[].class)))
                .thenReturn("QmSyntheticDocumentCid0001");
        when(ipfsStorageService.retrieveFile("QmSyntheticDocumentCid0001"))
                .thenReturn("%PDF-1.4\nSynthetic income proof content".getBytes());

        MockMultipartFile file = new MockMultipartFile(
                "file", "synthetic-payroll.pdf", "application/pdf", "%PDF-1.4\nSynthetic income proof content".getBytes());

        MvcResult uploadRes = mockMvc.perform(multipart("/api/documents/upload")
                        .file(file)
                        .param("applicationId", appRef)
                        .param("documentType", "INCOME_VERIFICATION")
                        .header("Authorization", "Bearer " + borrowerToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ipfsCid").value("QmSyntheticDocumentCid0001"))
                .andReturn();

        long docId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        // Failure guard: Other borrower cannot retrieve document
        mockMvc.perform(get("/api/documents/" + docId)
                        .header("Authorization", "Bearer " + otherBorrowerToken))
                .andExpect(status().isForbidden());

        // Authorized lender can retrieve document from IPFS
        mockMvc.perform(get("/api/documents/" + docId)
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isOk());

        // Failure guard: ML unavailable returns 503
        when(mlRiskClientService.requestPrediction(any()))
                .thenThrow(new ExternalServiceUnavailableException("ML down", "ML_SERVICE_UNAVAILABLE"));
        mockMvc.perform(post("/api/loans/" + appRef + "/risk-assessment")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.errorCode").value("ML_SERVICE_UNAVAILABLE"));

        // 8-11. ML service returns prediction & SHAP explanation
        doReturn(new RiskDtos.MlPredictResponse(
                appRef,
                "v1.0-xgboost",
                new BigDecimal("0.1450"),
                RiskCategory.LOW,
                "Low risk score from trained XGBoost model.",
                List.of(new RiskDtos.ShapFeatureDto(
                        "loan_percent_income", 0.18, new BigDecimal("-0.0420"), "DECREASES_RISK"))
        )).when(mlRiskClientService).requestPrediction(any());

        mockMvc.perform(post("/api/loans/" + appRef + "/risk-assessment")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.riskCategory").value("LOW"))
                .andExpect(jsonPath("$.data.shapExplanation[0].feature_name").value("loan_percent_income"));

        // Failure guard: Disbursement before approval is blocked
        mockMvc.perform(post("/api/loans/" + appRef + "/disburse")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DISBURSEMENT_REQUIRES_APPROVAL"));

        // Failure guard: Empty decision reason rejected
        mockMvc.perform(post("/api/loans/" + appRef + "/decision")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "APPROVED",
                                  "decisionReason": "   "
                                }
                                """))
                .andExpect(status().isBadRequest());

        // Failure guard: Borrower cannot submit a loan decision
        mockMvc.perform(post("/api/loans/" + appRef + "/decision")
                        .header("Authorization", "Bearer " + borrowerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "APPROVED",
                                  "decisionReason": "Unauthorized self-approval"
                                }
                                """))
                .andExpect(status().isForbidden());

        // 14-16. Lender approves application & confirms blockchain tx
        when(blockchainIntegrationService.approveLoan(anyString(), anyString()))
                .thenReturn(new BlockchainIntegrationService.BlockchainOperationResult(
                        BlockchainStatus.CONFIRMED,
                        "0xaaaa111111111111111111111111111111111111111111111111111111111111",
                        "Confirmed in block 10"
                ));

        mockMvc.perform(post("/api/loans/" + appRef + "/decision")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "APPROVED",
                                  "decisionReason": "Low ML risk score and verified demo KYC."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.decision").value("APPROVED"))
                .andExpect(jsonPath("$.data.blockchainStatus").value("CONFIRMED"));

        // Failure guard: Duplicate decision rejected with 409 CONFLICT
        mockMvc.perform(post("/api/loans/" + appRef + "/decision")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "decision": "REJECTED",
                                  "decisionReason": "Attempt duplicate override"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_LOAN_DECISION"));

        // 17. Initiate disbursement through smart contract
        when(blockchainIntegrationService.disburseLoan(anyString(), any()))
                .thenReturn(new BlockchainIntegrationService.BlockchainOperationResult(
                        BlockchainStatus.CONFIRMED,
                        "0xbbbb222222222222222222222222222222222222222222222222222222222222",
                        "Disbursed in block 11"
                ));

        mockMvc.perform(post("/api/loans/" + appRef + "/disburse")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.disbursementStatus").value("DISBURSED"));

        // 18 & 19. Record valid repayment & test negative / zero / excessive / failed blockchain repayments
        mockMvc.perform(post("/api/loans/" + appRef + "/repayments")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": 0}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/loans/" + appRef + "/repayments")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": -500}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/loans/" + appRef + "/repayments")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": 50000.00}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("REPAYMENT_EXCEEDS_BALANCE"));

        when(blockchainIntegrationService.recordRepayment(anyString(), any()))
                .thenReturn(new BlockchainIntegrationService.BlockchainOperationResult(
                        BlockchainStatus.CONFIRMED,
                        "0xcccc333333333333333333333333333333333333333333333333333333333333",
                        "Repayment settled"
                ));

        mockMvc.perform(post("/api/loans/" + appRef + "/repayments")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": 5000.00, \"referenceNote\": \"Installment 1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.repaymentStatus").value("CONFIRMED"));

        mockMvc.perform(get("/api/loans/" + appRef + "/repayment-summary")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalRepaid").value(5000.00))
                .andExpect(jsonPath("$.data.outstandingBalance").value(20000.00));

        // Failed blockchain repayment preserves balance and returns error
        when(blockchainIntegrationService.recordRepayment(anyString(), any()))
                .thenReturn(new BlockchainIntegrationService.BlockchainOperationResult(
                        BlockchainStatus.REVERTED,
                        "0xdddd444444444444444444444444444444444444444444444444444444444444",
                        "Execution reverted"
                ));

        mockMvc.perform(post("/api/loans/" + appRef + "/repayments")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": 1000.00}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("BLOCKCHAIN_REPAYMENT_FAILED"));

        // 20. Transaction history contains confirmed and reverted entries
        mockMvc.perform(get("/api/transactions")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(4));

        // 21. Verify intact SHA-256 audit hash chain
        mockMvc.perform(get("/api/audit/verify")
                        .header("Authorization", "Bearer " + auditorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valid").value(true));

        // Tamper with an audit event and confirm detection
        List<AuditEvent> events = auditEventRepository.findAllByOrderByIdAsc();
        assertThat(events).isNotEmpty();
        AuditEvent tampered = events.get(0);
        tampered.setEventDataJson("{\"tampered\":true}");
        auditEventRepository.saveAndFlush(tampered);

        mockMvc.perform(get("/api/audit/verify")
                        .header("Authorization", "Bearer " + auditorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valid").value(false))
                .andExpect(jsonPath("$.data.firstInvalidEventId").value(tampered.getId()));
    }

    private String registerUser(String email, UserRole role, String bankCode) throws Exception {
        AuthDtos.RegisterRequest req = new AuthDtos.RegisterRequest(
                "E2E " + role.name(),
                email,
                "Password123!",
                role,
                EmploymentType.FULL_TIME,
                "Cascade Tech",
                "Director",
                new BigDecimal("10000.00"),
                48,
                new BigDecimal("1500.00"),
                "+1 555 010 2020",
                "Seattle, WA",
                "VeriLend Institutional Desk",
                "Senior Underwriter",
                bankCode,
                null
        );
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }
}

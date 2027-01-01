package com.verilend.smartlending;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.enums.EmploymentType;
import com.verilend.smartlending.enums.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuthAndRbacIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void registerAndLoginWithJwtAndRefreshWorks() throws Exception {
        AuthDtos.RegisterRequest registerReq = new AuthDtos.RegisterRequest(
                "Alice Synthetic",
                "alice.auth@example.org",
                "SecurePass123!",
                UserRole.BORROWER,
                EmploymentType.FULL_TIME,
                "Northstar Corp",
                "Analyst",
                new BigDecimal("8500.00"),
                36,
                new BigDecimal("1200.00"),
                "+1 555 010 1111",
                "Austin, TX",
                null,
                null
        );

        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.role").value("BORROWER"))
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.path("data").path("accessToken").asText();
        String refreshToken = regJson.path("data").path("refreshToken").asText();

        // /api/auth/me requires valid JWT
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("alice.auth@example.org"));

        // Login with valid credentials
        AuthDtos.LoginRequest loginReq = new AuthDtos.LoginRequest("alice.auth@example.org", "SecurePass123!");
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());

        // Refresh token rotation
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AuthDtos.RefreshTokenRequest(refreshToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());
    }

    @Test
    void invalidCredentialsAndInvalidJwtAreRejected() throws Exception {
        AuthDtos.LoginRequest badLogin = new AuthDtos.LoginRequest("nobody@example.org", "WrongPass!");
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badLogin)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void roleAuthorizationEnforcesBorrowerAndLenderBoundaries() throws Exception {
        // Register Borrower
        String borrowerToken = registerAndGetToken("bob.rbac@example.org", UserRole.BORROWER, null);
        // Register Lender (must use verified bank domain + matching registration code)
        String lenderToken = registerAndGetToken("lenny.rbac@hdfcbank.com", UserRole.LENDER, "RBI-HDFC-001");

        // Borrower cannot list all platform loans (LENDER/ADMIN/AUDITOR only)
        mockMvc.perform(get("/api/loans")
                        .header("Authorization", "Bearer " + borrowerToken))
                .andExpect(status().isForbidden());

        // Lender cannot create a borrower loan application
        mockMvc.perform(post("/api/loans")
                        .header("Authorization", "Bearer " + lenderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "requestedAmount": 10000,
                                  "tenureMonths": 12,
                                  "loanPurpose": "Should fail for lender"
                                }
                                """))
                .andExpect(status().isForbidden());

        // Lender can list loans
        mockMvc.perform(get("/api/loans")
                        .header("Authorization", "Bearer " + lenderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        // Demo identity verification rejects prohibited real government IDs
        mockMvc.perform(post("/api/auth/identity/verify")
                        .header("Authorization", "Bearer " + borrowerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "verificationMethod": "AADHAAR_OTP",
                                  "credentialReference": "AADHAAR-1234-5678"
                                }
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("PROHIBITED_IDENTITY_DOCUMENT"));

        // Synthetic demo identity verification succeeds
        MvcResult idRes = mockMvc.perform(post("/api/auth/identity/verify")
                        .header("Authorization", "Bearer " + borrowerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "verificationMethod": "DEMO_ZK_PROOF",
                                  "credentialReference": "SYNTHETIC-DID-9988"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.demoVerification").value(true))
                .andReturn();
        assertThat(idRes.getResponse().getContentAsString()).contains("DEMO_VERIFIED");
    }

    private String registerAndGetToken(String email, UserRole role, String bankCode) throws Exception {
        AuthDtos.RegisterRequest req = new AuthDtos.RegisterRequest(
                "Test User " + role,
                email,
                "Password123!",
                role,
                EmploymentType.FULL_TIME,
                "Demo Corp",
                "Engineer",
                new BigDecimal("9000.00"),
                24,
                new BigDecimal("500.00"),
                "+1 555 019 9999",
                "Boston, MA",
                "Aegis Desk",
                "Underwriter",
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

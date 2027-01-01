package com.verilend.smartlending;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.enums.EmploymentType;
import com.verilend.smartlending.enums.UserRole;
import com.verilend.smartlending.integration.ipfs.IpfsStorageService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "app.otp.require-verified-registration=true",
        "spring.mail.host=smtp.test.local",
        "spring.mail.username=noreply@verilend.local"
})
@Transactional
class SecurityHardeningIntegrationTest {

    private static final Pattern SIX_DIGIT_OTP = Pattern.compile("\\b(\\d{6})\\b");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private IpfsStorageService ipfsStorageService;

    @MockitoBean
    private JavaMailSender javaMailSender;

    @Test
    void lenderBankVerificationBlocksFakeAndPersonalEmails() throws Exception {
        mockMvc.perform(post("/api/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "attacker@gmail.com",
                                  "role": "LENDER",
                                  "bankCode": "RBI-HDFC-001"
                                }
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("INVALID_LENDER_DOMAIN"));

        mockMvc.perform(post("/api/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "fake.officer@icicibank.com",
                                  "role": "LENDER",
                                  "bankCode": "RBI-HDFC-001"
                                }
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("BANK_VERIFICATION_FAILED"));

        verifyNoInteractions(javaMailSender);
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void smtpOtpVerificationDoesNotLeakCodeAndHandlesDeliveryFailures() throws Exception {
        String email = "verified.officer.smtp@hdfcbank.com";

        // Direct registration without OTP verification is rejected
        AuthDtos.RegisterRequest bypassAttempt = new AuthDtos.RegisterRequest(
                "Bypass Attempt", email, "SecurePass123!", UserRole.LENDER,
                null, null, null, null, null, null, null, null,
                "HDFC Bank Ltd.", "Credit Officer", "RBI-HDFC-001", null
        );
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bypassAttempt)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("EMAIL_OTP_REQUIRED"));

        // SMTP outage fails closed with 503 MAIL_DELIVERY_FAILED
        doThrow(new MailSendException("SMTP timeout")).when(javaMailSender).send(any(SimpleMailMessage.class));
        mockMvc.perform(post("/api/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "verified.officer.smtp@hdfcbank.com",
                                  "role": "LENDER",
                                  "bankCode": "RBI-HDFC-001"
                                }
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.errorCode").value("MAIL_DELIVERY_FAILED"));

        // Real SMTP send dispatches 6-digit OTP without leaking it in HTTP JSON
        reset(javaMailSender);
        MvcResult otpRes = mockMvc.perform(post("/api/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "verified.officer.smtp@hdfcbank.com",
                                  "role": "LENDER",
                                  "bankCode": "RBI-HDFC-001"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deliveryMode").value("SMTP"))
                .andExpect(jsonPath("$.data.demoOtpPreview").doesNotExist())
                .andReturn();

        ArgumentCaptor<SimpleMailMessage> mailCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender).send(mailCaptor.capture());
        String emailBody = mailCaptor.getValue().getText();
        Matcher matcher = SIX_DIGIT_OTP.matcher(emailBody);
        assertThat(matcher.find()).isTrue();
        String realOtp = matcher.group(1);
        assertThat(otpRes.getResponse().getContentAsString()).doesNotContain(realOtp);

        String wrongOtp = realOtp.equals("000000") ? "111111" : "000000";
        mockMvc.perform(post("/api/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"email\":\"%s\",\"otpCode\":\"%s\"}", email, wrongOtp)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("INVALID_OTP"));

        mockMvc.perform(post("/api/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"email\":\"%s\",\"otpCode\":\"%s\"}", email, realOtp)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verified").value(true));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bypassAttempt)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.user.emailVerified").value(true))
                .andExpect(jsonPath("$.data.user.bankVerified").value(true))
                .andExpect(jsonPath("$.data.user.bankCode").value("RBI-HDFC-001"));
    }

    @Test
    void borrowerDocumentUploadBlocksExecutablesXssAndPathTraversal() throws Exception {
        String email = "secure.borrower@example.org";
        mockMvc.perform(post("/api/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"secure.borrower@example.org\",\"role\":\"BORROWER\"}"))
                .andExpect(status().isOk());

        ArgumentCaptor<SimpleMailMessage> mailCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(javaMailSender).send(mailCaptor.capture());
        Matcher matcher = SIX_DIGIT_OTP.matcher(mailCaptor.getValue().getText());
        assertThat(matcher.find()).isTrue();
        String otp = matcher.group(1);

        AuthDtos.RegisterRequest reg = new AuthDtos.RegisterRequest(
                "Secure Borrower", email, "SecurePass123!", UserRole.BORROWER,
                EmploymentType.FULL_TIME, "Safe Corp", "Engineer",
                new BigDecimal("45000.00"), 36, new BigDecimal("5000.00"),
                "+91 90000 00001", "Hyderabad", null, null, null, otp
        );
        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated())
                .andReturn();
        String token = objectMapper.readTree(regRes.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        MvcResult loanRes = mockMvc.perform(post("/api/loans")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "requestedAmount": 100000,
                                  "tenureMonths": 24,
                                  "loanPurpose": "Equipment Upgrade"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String appRef = objectMapper.readTree(loanRes.getResponse().getContentAsString())
                .path("data").path("applicationReference").asText();

        MockMultipartFile traversal = new MockMultipartFile(
                "file", "../../etc/passwd.pdf", "application/pdf", "%PDF-1.4\nhi".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/documents/upload")
                        .file(traversal)
                        .param("applicationId", appRef)
                        .param("documentType", "INCOME_VERIFICATION")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("INVALID_FILENAME"));

        MockMultipartFile exeAsPdf = new MockMultipartFile(
                "file", "invoice.pdf", "application/pdf", new byte[]{'M', 'Z', 0x50, 0x00, 0x02});
        mockMvc.perform(multipart("/api/documents/upload")
                        .file(exeAsPdf)
                        .param("applicationId", appRef)
                        .param("documentType", "INCOME_VERIFICATION")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("MALICIOUS_FILE_SIGNATURE"));

        MockMultipartFile xssTxt = new MockMultipartFile(
                "file", "statement.txt", "text/plain",
                "<script>fetch('https://evil.site')</script>".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/documents/upload")
                        .file(xssTxt)
                        .param("applicationId", appRef)
                        .param("documentType", "INCOME_VERIFICATION")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("MALICIOUS_FILE_CONTENT"));

        MockMultipartFile doubleExt = new MockMultipartFile(
                "file", "salary.exe.pdf", "application/pdf", "%PDF-1.4\nok".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/documents/upload")
                        .file(doubleExt)
                        .param("applicationId", appRef)
                        .param("documentType", "INCOME_VERIFICATION")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("PROHIBITED_EXECUTABLE_FILE"));

        when(ipfsStorageService.uploadFile(anyString(), any(byte[].class))).thenReturn("QmValidPdfCid999");
        MockMultipartFile validPdf = new MockMultipartFile(
                "file", "payslip_synthetic.pdf", "application/pdf",
                "%PDF-1.4\nSynthetic Salary Statement".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/documents/upload")
                        .file(validPdf)
                        .param("applicationId", appRef)
                        .param("documentType", "INCOME_VERIFICATION")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.ipfsCid").value("QmValidPdfCid999"));
    }
}

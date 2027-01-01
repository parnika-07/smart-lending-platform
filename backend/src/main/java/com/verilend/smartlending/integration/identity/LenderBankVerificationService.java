package com.verilend.smartlending.integration.identity;

import com.verilend.smartlending.exception.BusinessRuleException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Verifies that any LENDER signup belongs to an approved financial institution
 * using both official domain verification and a matching bank license/registration code.
 * Blocks personal/disposable email domains (gmail.com, yahoo.com, etc.) at signup.
 */
@Service
public class LenderBankVerificationService {

    public record RegisteredBank(
            String emailDomain,
            String bankCode,
            String officialName
    ) {}

    private static final Set<String> BLOCKED_PERSONAL_DOMAINS = Set.of(
            "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "hotmail.com",
            "outlook.com", "live.com", "icloud.com", "proton.me", "protonmail.com",
            "rediffmail.com", "mailinator.com", "yopmail.com", "tempmail.com", "guerrillamail.com"
    );

    private static final Map<String, RegisteredBank> APPROVED_BANK_REGISTRY = Map.of(
            "verilend.local", new RegisteredBank("verilend.local", "INST-VERILEND-001", "Aegis Institutional Credit Desk"),
            "hdfcbank.com", new RegisteredBank("hdfcbank.com", "RBI-HDFC-001", "HDFC Bank Ltd."),
            "icicibank.com", new RegisteredBank("icicibank.com", "RBI-ICICI-002", "ICICI Bank Ltd."),
            "sbi.co.in", new RegisteredBank("sbi.co.in", "RBI-SBI-003", "State Bank of India"),
            "axisbank.com", new RegisteredBank("axisbank.com", "RBI-AXIS-004", "Axis Bank Ltd."),
            "kotak.com", new RegisteredBank("kotak.com", "RBI-KOTAK-005", "Kotak Mahindra Bank"),
            "aegiscredit.com", new RegisteredBank("aegiscredit.com", "INST-AEGIS-001", "Aegis Institutional Credit Desk")
    );

    public RegisteredBank verifyLenderInstitution(String email, String bankCode) {
        if (email == null || !email.contains("@")) {
            throw new BusinessRuleException("A valid institutional email is required.", "INVALID_EMAIL");
        }

        String domain = email.substring(email.indexOf('@') + 1).trim().toLowerCase(Locale.ROOT);
        if (BLOCKED_PERSONAL_DOMAINS.contains(domain)) {
            throw new BusinessRuleException(
                    "Personal email domain '@" + domain + "' is not permitted for LENDER accounts. Use an official bank domain.",
                    "INVALID_LENDER_DOMAIN"
            );
        }

        RegisteredBank registered = APPROVED_BANK_REGISTRY.get(domain);
        if (registered == null) {
            throw new BusinessRuleException(
                    "Domain '@" + domain + "' is not in the authorized bank registry.",
                    "UNREGISTERED_BANK_DOMAIN"
            );
        }

        String normalizedCode = bankCode == null ? "" : bankCode.trim().toUpperCase(Locale.ROOT);
        if (normalizedCode.isEmpty()) {
            throw new BusinessRuleException(
                    "Bank registration / license code is required for LENDER verification.",
                    "BANK_CODE_REQUIRED"
            );
        }

        if (!registered.bankCode().equals(normalizedCode)) {
            throw new BusinessRuleException(
                    "Bank registration code does not match institutional domain '@" + domain + "'.",
                    "BANK_VERIFICATION_FAILED"
            );
        }

        return registered;
    }

    public List<RegisteredBank> listApprovedBanks() {
        return APPROVED_BANK_REGISTRY.values().stream()
                .sorted((a, b) -> a.officialName().compareToIgnoreCase(b.officialName()))
                .toList();
    }
}

package com.verilend.smartlending.config;

import com.verilend.smartlending.dto.AuthDtos;
import com.verilend.smartlending.enums.EmploymentType;
import com.verilend.smartlending.enums.UserRole;
import com.verilend.smartlending.repository.UserRepository;
import com.verilend.smartlending.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

import java.math.BigDecimal;

@Configuration
@Profile({"dev", "local"})
public class DevSeedConfig {

    @Bean
    CommandLineRunner seedDefaultUsers(
            UserRepository userRepository,
            AuthService authService,
            @Value("${app.seed-demo-data:true}") boolean seedEnabled) {
        return args -> {
            if (!seedEnabled) {
                return;
            }

            if (!userRepository.existsByEmailIgnoreCase("lender@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "Elena Vance",
                        "lender@verilend.local",
                        "LenderPass123!",
                        UserRole.LENDER,
                        null, null, null, null, null, null, null, null,
                        "Aegis Institutional Credit Desk",
                        "Senior Credit Underwriter",
                        "INST-VERILEND-001",
                        null
                ));
            }

            if (!userRepository.existsByEmailIgnoreCase("borrower@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "Marcus Sterling",
                        "borrower@verilend.local",
                        "BorrowerPass123!",
                        UserRole.BORROWER,
                        EmploymentType.FULL_TIME,
                        "Northstar Logistics Corp",
                        "Operations Director",
                        new BigDecimal("11400.00"),
                        62,
                        new BigDecimal("2150.00"),
                        "+1 (555) 014-2810",
                        "Austin, TX",
                        null,
                        null
                ));
            }

            if (!userRepository.existsByEmailIgnoreCase("priya.nair@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "Priya Nair",
                        "priya.nair@verilend.local",
                        "PriyaPass123!",
                        UserRole.BORROWER,
                        EmploymentType.FULL_TIME,
                        "Vertex Cloud Systems",
                        "Principal Software Engineer",
                        new BigDecimal("14500.00"),
                        72,
                        new BigDecimal("900.00"),
                        "+1 (555) 018-4401",
                        "Seattle, WA",
                        null,
                        null
                ));
            }

            if (!userRepository.existsByEmailIgnoreCase("david.kim@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "David Kim",
                        "david.kim@verilend.local",
                        "DavidPass123!",
                        UserRole.BORROWER,
                        EmploymentType.SELF_EMPLOYED,
                        "Harborline Design Studio",
                        "Founder",
                        new BigDecimal("6800.00"),
                        30,
                        new BigDecimal("1800.00"),
                        "+1 (555) 018-4402",
                        "Chicago, IL",
                        null,
                        null
                ));
            }

            if (!userRepository.existsByEmailIgnoreCase("sofia.mendez@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "Sofia Mendez",
                        "sofia.mendez@verilend.local",
                        "SofiaPass123!",
                        UserRole.BORROWER,
                        EmploymentType.CONTRACT,
                        "Independent Consulting",
                        "Retail Consultant",
                        new BigDecimal("3400.00"),
                        10,
                        new BigDecimal("2200.00"),
                        "+1 (555) 018-4403",
                        "Miami, FL",
                        null,
                        null
                ));
            }

            if (!userRepository.existsByEmailIgnoreCase("auditor@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "System Auditor",
                        "auditor@verilend.local",
                        "AuditorPass123!",
                        UserRole.AUDITOR,
                        null, null, null, null, null, null, null, null,
                        null,
                        null
                ));
            }

            if (!userRepository.existsByEmailIgnoreCase("admin@verilend.local")) {
                authService.registerSeedUser(new AuthDtos.RegisterRequest(
                        "Platform Admin",
                        "admin@verilend.local",
                        "AdminPass123!",
                        UserRole.ADMIN,
                        null, null, null, null, null, null, null, null,
                        null,
                        null
                ));
            }
        };
    }
}

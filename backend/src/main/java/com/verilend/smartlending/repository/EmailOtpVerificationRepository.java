package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.EmailOtpVerification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailOtpVerificationRepository extends JpaRepository<EmailOtpVerification, Long> {
    Optional<EmailOtpVerification> findTopByEmailIgnoreCaseOrderByIdDesc(String email);
    void deleteByEmailIgnoreCase(String email);
}

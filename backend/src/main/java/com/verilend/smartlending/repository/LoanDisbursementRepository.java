package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.LoanDisbursement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface LoanDisbursementRepository extends JpaRepository<LoanDisbursement, Long> {
    Optional<LoanDisbursement> findByApplicationId(Long applicationId);
}

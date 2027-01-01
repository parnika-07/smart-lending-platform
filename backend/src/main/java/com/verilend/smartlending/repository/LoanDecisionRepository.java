package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.LoanDecision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface LoanDecisionRepository extends JpaRepository<LoanDecision, Long> {
    Optional<LoanDecision> findByApplicationId(Long applicationId);
}

package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.RiskAssessment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RiskAssessmentRepository extends JpaRepository<RiskAssessment, Long> {
    Optional<RiskAssessment> findByApplicationId(Long applicationId);
}

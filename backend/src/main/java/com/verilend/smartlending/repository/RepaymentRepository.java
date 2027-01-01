package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.Repayment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RepaymentRepository extends JpaRepository<Repayment, Long> {
    List<Repayment> findAllByApplicationIdOrderByRepaymentDateDesc(Long applicationId);
}

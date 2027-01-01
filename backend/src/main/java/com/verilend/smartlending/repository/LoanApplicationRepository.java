package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.LoanApplication;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;

public interface LoanApplicationRepository
        extends JpaRepository<LoanApplication, Long>, JpaSpecificationExecutor<LoanApplication> {
    Optional<LoanApplication> findByApplicationReference(String applicationReference);
    Page<LoanApplication> findAllByBorrowerId(Long borrowerId, Pageable pageable);
}

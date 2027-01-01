package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.LoanDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoanDocumentRepository extends JpaRepository<LoanDocument, Long> {
    List<LoanDocument> findAllByApplicationIdOrderByUploadedAtDesc(Long applicationId);
}

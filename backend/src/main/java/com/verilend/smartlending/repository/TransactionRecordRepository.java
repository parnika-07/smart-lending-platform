package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.TransactionRecord;
import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.enums.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TransactionRecordRepository extends JpaRepository<TransactionRecord, Long> {
    List<TransactionRecord> findAllByOrderByCreatedAtDesc();
    List<TransactionRecord> findAllByApplicationIdOrderByCreatedAtDesc(Long applicationId);
    List<TransactionRecord> findAllByTransactionTypeOrderByCreatedAtDesc(TransactionType type);
    List<TransactionRecord> findAllByBlockchainStatusOrderByCreatedAtDesc(BlockchainStatus status);
}

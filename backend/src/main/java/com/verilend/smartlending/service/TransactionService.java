package com.verilend.smartlending.service;

import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.entity.TransactionRecord;
import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.enums.TransactionType;
import com.verilend.smartlending.repository.TransactionRecordRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TransactionService {

    private final TransactionRecordRepository transactionRecordRepository;

    public TransactionService(TransactionRecordRepository transactionRecordRepository) {
        this.transactionRecordRepository = transactionRecordRepository;
    }

    @Transactional(readOnly = true)
    public List<LoanDtos.TransactionDto> getTransactions(
            TransactionType type,
            BlockchainStatus status,
            String search) {
        String q = search == null ? "" : search.trim().toLowerCase();

        return transactionRecordRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(tx -> type == null || tx.getTransactionType() == type)
                .filter(tx -> status == null || tx.getBlockchainStatus() == status)
                .filter(tx -> {
                    if (q.isEmpty()) return true;
                    String appRef = tx.getApplication().getApplicationReference().toLowerCase();
                    String borrower = tx.getApplication().getBorrower().getUser().getFullName().toLowerCase();
                    String hash = tx.getTransactionHash() != null ? tx.getTransactionHash().toLowerCase() : "";
                    return String.valueOf(tx.getId()).contains(q)
                            || appRef.contains(q)
                            || borrower.contains(q)
                            || hash.contains(q);
                })
                .map(this::toDto)
                .toList();
    }

    private LoanDtos.TransactionDto toDto(TransactionRecord tx) {
        return new LoanDtos.TransactionDto(
                tx.getId(),
                tx.getApplication().getApplicationReference(),
                tx.getApplication().getBorrower().getUser().getFullName(),
                tx.getTransactionType(),
                tx.getAmount(),
                tx.getTransactionHash(),
                tx.getBlockchainStatus(),
                tx.getInitiatedBy(),
                tx.getNotes(),
                tx.getFailureReason(),
                tx.getCreatedAt()
        );
    }
}

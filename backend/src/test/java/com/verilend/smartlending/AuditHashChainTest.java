package com.verilend.smartlending;

import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.entity.AuditEvent;
import com.verilend.smartlending.repository.AuditEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AuditHashChainTest {

    @Autowired
    private AuditService auditService;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Test
    void detectsValidChainModifiedRecordAndBrokenPreviousHash() {
        auditService.recordEvent(null, "ACTION_ONE", "LOAN", "APP-1", Map.of("step", 1));
        AuditEvent second = auditService.recordEvent(null, "ACTION_TWO", "LOAN", "APP-1", Map.of("step", 2));
        auditService.recordEvent(null, "ACTION_THREE", "LOAN", "APP-1", Map.of("step", 3));

        var validResult = auditService.verifyLedgerIntegrity();
        assertThat(validResult.valid()).isTrue();
        assertThat(validResult.totalEventsChecked()).isGreaterThanOrEqualTo(3);

        // Break previousHash on second event
        List<AuditEvent> all = auditEventRepository.findAllByOrderByIdAsc();
        AuditEvent target = all.stream().filter(e -> e.getId().equals(second.getId())).findFirst().orElseThrow();
        String originalPrev = target.getPreviousHash();
        target.setPreviousHash("f".repeat(64));
        auditEventRepository.saveAndFlush(target);

        var brokenPrevResult = auditService.verifyLedgerIntegrity();
        assertThat(brokenPrevResult.valid()).isFalse();
        assertThat(brokenPrevResult.firstInvalidEventId()).isEqualTo(target.getId());
        assertThat(brokenPrevResult.failureReason()).contains("previous_hash mismatch");

        // Restore previousHash, then tamper with payload to verify current_hash detection
        target.setPreviousHash(originalPrev);
        target.setAction("TAMPERED_ACTION");
        auditEventRepository.saveAndFlush(target);

        var tamperedResult = auditService.verifyLedgerIntegrity();
        assertThat(tamperedResult.valid()).isFalse();
        assertThat(tamperedResult.firstInvalidEventId()).isEqualTo(target.getId());
        assertThat(tamperedResult.failureReason()).contains("current_hash mismatch");
    }
}

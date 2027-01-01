package com.verilend.smartlending.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.verilend.smartlending.dto.AuditDtos;
import com.verilend.smartlending.entity.AuditEvent;
import com.verilend.smartlending.repository.AuditEventRepository;
import com.verilend.smartlending.util.HashUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class AuditService {

    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper canonicalMapper;

    public AuditService(AuditEventRepository auditEventRepository, ObjectMapper objectMapper) {
        this.auditEventRepository = auditEventRepository;
        this.canonicalMapper = objectMapper.copy()
                .configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true);
    }

    @Transactional
    public synchronized AuditEvent recordEvent(
            Long actorId,
            String action,
            String entityType,
            String entityId,
            Map<String, Object> eventData) {

        String previousHash = auditEventRepository.findTopByOrderByIdDesc()
                .map(AuditEvent::getCurrentHash)
                .orElse(HashUtil.GENESIS_HASH);

        // Truncate to millis for deterministic cross-DB (PostgreSQL/H2) round-trip precision
        Instant createdAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        String eventDataJson = serializeCanonical(eventData);
        String currentHash = computeEventHash(
                actorId, action, entityType, entityId, eventDataJson, previousHash, createdAt);

        AuditEvent event = new AuditEvent();
        event.setActorId(actorId);
        event.setAction(action);
        event.setEntityType(entityType);
        event.setEntityId(entityId);
        event.setEventDataJson(eventDataJson);
        event.setPreviousHash(previousHash);
        event.setCurrentHash(currentHash);
        event.setCreatedAt(createdAt);

        return auditEventRepository.save(event);
    }

    @Transactional(readOnly = true)
    public List<AuditDtos.AuditEventDto> getAllEvents() {
        return auditEventRepository.findAllByOrderByIdDesc().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AuditDtos.AuditVerificationResultDto verifyLedgerIntegrity() {
        List<AuditEvent> events = auditEventRepository.findAllByOrderByIdAsc();
        String expectedPrevHash = HashUtil.GENESIS_HASH;

        for (AuditEvent event : events) {
            if (!expectedPrevHash.equals(event.getPreviousHash())) {
                return new AuditDtos.AuditVerificationResultDto(
                        false,
                        events.size(),
                        event.getId(),
                        "Broken hash chain: previous_hash mismatch at event ID " + event.getId(),
                        Instant.now(),
                        "Database SHA-256 audit hash-chain check (separate from Ethereum on-chain verification)."
                );
            }

            String recomputed = computeEventHash(
                    event.getActorId(),
                    event.getAction(),
                    event.getEntityType(),
                    event.getEntityId(),
                    event.getEventDataJson(),
                    event.getPreviousHash(),
                    event.getCreatedAt().truncatedTo(ChronoUnit.MILLIS)
            );

            if (!recomputed.equals(event.getCurrentHash())) {
                return new AuditDtos.AuditVerificationResultDto(
                        false,
                        events.size(),
                        event.getId(),
                        "Tampered audit record detected: current_hash mismatch at event ID " + event.getId(),
                        Instant.now(),
                        "Database SHA-256 audit hash-chain check (separate from Ethereum on-chain verification)."
                );
            }

            expectedPrevHash = event.getCurrentHash();
        }

        return new AuditDtos.AuditVerificationResultDto(
                true,
                events.size(),
                null,
                null,
                Instant.now(),
                "Database SHA-256 audit hash-chain verified intact (separate from Ethereum on-chain verification)."
        );
    }

    public String computeEventHash(
            Long actorId,
            String action,
            String entityType,
            String entityId,
            String eventDataJson,
            String previousHash,
            Instant createdAt) {
        String canonicalPayload = String.join("|",
                actorId == null ? "SYSTEM" : String.valueOf(actorId),
                action,
                entityType,
                entityId,
                String.valueOf(createdAt.toEpochMilli()),
                eventDataJson,
                previousHash
        );
        return HashUtil.sha256Hex(canonicalPayload);
    }

    private String serializeCanonical(Map<String, Object> data) {
        try {
            Map<String, Object> sorted = data == null ? Map.of() : new TreeMap<>(data);
            return canonicalMapper.writeValueAsString(sorted);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize audit event payload", e);
        }
    }

    private AuditDtos.AuditEventDto toDto(AuditEvent event) {
        return new AuditDtos.AuditEventDto(
                event.getId(),
                event.getActorId(),
                event.getAction(),
                event.getEntityType(),
                event.getEntityId(),
                event.getEventDataJson(),
                event.getPreviousHash(),
                event.getCurrentHash(),
                event.getCreatedAt()
        );
    }
}

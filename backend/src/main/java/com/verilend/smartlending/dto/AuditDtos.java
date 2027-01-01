package com.verilend.smartlending.dto;

import java.time.Instant;
import java.util.List;

public final class AuditDtos {
    private AuditDtos() {}

    public record AuditEventDto(
            Long id,
            Long actorId,
            String action,
            String entityType,
            String entityId,
            String eventDataJson,
            String previousHash,
            String currentHash,
            Instant createdAt
    ) {}

    public record AuditVerificationResultDto(
            boolean valid,
            int totalEventsChecked,
            Long firstInvalidEventId,
            String failureReason,
            Instant verifiedAt,
            String notice
    ) {}

    public record AuditEventsResponse(
            List<AuditEventDto> events,
            int count
    ) {}
}

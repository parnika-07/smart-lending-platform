package com.verilend.smartlending.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.verilend.smartlending.audit.AuditService;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.entity.LoanApplication;
import com.verilend.smartlending.entity.LoanDocument;
import com.verilend.smartlending.enums.UserRole;
import com.verilend.smartlending.exception.BusinessRuleException;
import com.verilend.smartlending.exception.ForbiddenOperationException;
import com.verilend.smartlending.exception.ResourceNotFoundException;
import com.verilend.smartlending.integration.ipfs.IpfsStorageService;
import com.verilend.smartlending.repository.LoanDocumentRepository;
import com.verilend.smartlending.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class DocumentService {

    private static final long MAX_FILE_BYTES = 10L * 1024L * 1024L;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/png",
            "image/jpeg",
            "text/plain",
            "application/json"
    );
    private static final Map<String, Set<String>> MIME_TO_EXTENSIONS = Map.of(
            "application/pdf", Set.of(".pdf"),
            "image/png", Set.of(".png"),
            "image/jpeg", Set.of(".jpg", ".jpeg"),
            "text/plain", Set.of(".txt"),
            "application/json", Set.of(".json")
    );
    private static final List<String> DANGEROUS_EXTENSIONS = List.of(
            ".exe", ".bat", ".cmd", ".sh", ".ps1", ".vbs", ".js", ".mjs",
            ".html", ".htm", ".svg", ".php", ".jsp", ".scr", ".dll", ".jar"
    );

    private final LoanApplicationService loanApplicationService;
    private final LoanDocumentRepository loanDocumentRepository;
    private final IpfsStorageService ipfsStorageService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public DocumentService(
            LoanApplicationService loanApplicationService,
            LoanDocumentRepository loanDocumentRepository,
            IpfsStorageService ipfsStorageService,
            AuditService auditService,
            ObjectMapper objectMapper) {
        this.loanApplicationService = loanApplicationService;
        this.loanDocumentRepository = loanDocumentRepository;
        this.ipfsStorageService = ipfsStorageService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public LoanDtos.DocumentDto uploadDocument(
            String applicationIdOrRef,
            String documentType,
            MultipartFile file,
            AuthenticatedUser currentUser) {

        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("Uploaded file cannot be empty.", "EMPTY_DOCUMENT");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new BusinessRuleException("File exceeds maximum 10MB limit.", "FILE_TOO_LARGE");
        }

        String contentType = file.getContentType() != null
                ? file.getContentType().toLowerCase(Locale.ROOT)
                : "application/octet-stream";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new BusinessRuleException(
                    "Unsupported file type '" + contentType + "'. Allowed: PDF, PNG, JPEG, TXT, JSON.",
                    "INVALID_DOCUMENT_TYPE"
            );
        }

        String originalFilename = file.getOriginalFilename() != null
                ? file.getOriginalFilename().trim()
                : "";
        validateFilenameAndExtension(originalFilename, contentType);

        String upperCheck = (documentType + "_" + originalFilename).toUpperCase(Locale.ROOT);
        if (upperCheck.contains("AADHAAR") || upperCheck.contains("PAN_CARD")
                || upperCheck.contains("PASSPORT") || upperCheck.contains("SSN")) {
            throw new BusinessRuleException(
                    "Real government identity documents (Aadhaar, PAN, SSN) are prohibited; upload synthetic documents only.",
                    "PROHIBITED_DOCUMENT_CONTENT"
            );
        }

        LoanApplication app = loanApplicationService.resolveLoanWithAccessCheck(applicationIdOrRef, currentUser);

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new BusinessRuleException("Unable to read uploaded document stream.", "FILE_READ_ERROR");
        }

        validateMagicBytesAndScanPayload(contentType, bytes);

        String cid = ipfsStorageService.uploadFile(originalFilename, bytes);

        LoanDocument doc = new LoanDocument();
        doc.setApplication(app);
        doc.setDocumentType(documentType.trim().toUpperCase());
        doc.setIpfsCid(cid);
        doc.setOriginalFilename(originalFilename);
        doc.setContentType(contentType);
        doc.setFileSizeBytes(file.getSize());
        doc.setPlaceholderCid(false);
        doc.setVerificationStatus("IPFS_PINNED");
        LoanDocument saved = loanDocumentRepository.save(doc);

        auditService.recordEvent(
                currentUser.getId(),
                "DOCUMENT_UPLOADED",
                "LOAN_DOCUMENT",
                String.valueOf(saved.getId()),
                Map.of(
                        "applicationReference", app.getApplicationReference(),
                        "documentType", saved.getDocumentType(),
                        "ipfsCid", saved.getIpfsCid()
                )
        );

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public LoanDtos.DocumentDto getDocumentMetadata(Long documentId, AuthenticatedUser currentUser) {
        LoanDocument doc = resolveDocumentWithAccessCheck(documentId, currentUser);
        return toDto(doc);
    }

    @Transactional(readOnly = true)
    public RetrievedDocument downloadDocument(Long documentId, AuthenticatedUser currentUser) {
        LoanDocument doc = resolveDocumentWithAccessCheck(documentId, currentUser);
        byte[] content = ipfsStorageService.retrieveFile(doc.getIpfsCid());
        return new RetrievedDocument(doc.getOriginalFilename(), doc.getContentType(), content);
    }

    private LoanDocument resolveDocumentWithAccessCheck(Long documentId, AuthenticatedUser currentUser) {
        LoanDocument doc = loanDocumentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Document not found: " + documentId, "DOCUMENT_NOT_FOUND"));

        if (currentUser.getRole() == UserRole.BORROWER) {
            Long ownerUserId = doc.getApplication().getBorrower().getUser().getId();
            if (!ownerUserId.equals(currentUser.getId())) {
                throw new ForbiddenOperationException(
                        "Access denied: cannot view or retrieve another borrower's documents.",
                        "DOCUMENT_ACCESS_DENIED"
                );
            }
        }
        return doc;
    }

    private void validateFilenameAndExtension(String filename, String contentType) {
        if (filename.isEmpty()
                || filename.length() > 180
                || filename.contains("..")
                || filename.contains("/")
                || filename.contains("\\")
                || filename.indexOf('\0') >= 0) {
            throw new BusinessRuleException(
                    "Invalid or unsafe filename detected (path traversal or control characters blocked).",
                    "INVALID_FILENAME"
            );
        }

        String lower = filename.toLowerCase(Locale.ROOT);
        for (String dangerousExt : DANGEROUS_EXTENSIONS) {
            if (lower.endsWith(dangerousExt) || lower.contains(dangerousExt + ".")) {
                throw new BusinessRuleException(
                        "Executable or active script extension blocked by upload security filter.",
                        "PROHIBITED_EXECUTABLE_FILE"
                );
            }
        }

        Set<String> expectedExtensions = MIME_TO_EXTENSIONS.getOrDefault(contentType, Set.of());
        boolean matchesExt = expectedExtensions.stream().anyMatch(lower::endsWith);
        if (!matchesExt) {
            throw new BusinessRuleException(
                    "File extension does not match declared MIME type '" + contentType + "'.",
                    "FILE_EXTENSION_MISMATCH"
            );
        }
    }

    private void validateMagicBytesAndScanPayload(String contentType, byte[] bytes) {
        if (bytes.length < 2) {
            throw new BusinessRuleException("File content is too short or corrupted.", "CORRUPTED_FILE");
        }

        // Reject common executable/archive binary signatures regardless of filename/MIME
        if ((bytes[0] == 'M' && bytes[1] == 'Z')
                || (bytes.length >= 4 && bytes[0] == 0x7F && bytes[1] == 'E' && bytes[2] == 'L' && bytes[3] == 'F')
                || (bytes.length >= 4 && bytes[0] == 'P' && bytes[1] == 'K' && bytes[2] == 0x03 && bytes[3] == 0x04)) {
            throw new BusinessRuleException(
                    "Executable or archive binary signature detected; upload blocked.",
                    "MALICIOUS_FILE_SIGNATURE"
            );
        }

        switch (contentType) {
            case "application/pdf" -> {
                if (bytes.length < 5
                        || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D'
                        || bytes[3] != 'F' || bytes[4] != '-') {
                    throw new BusinessRuleException(
                            "File header failed PDF magic-byte (%PDF-) verification.",
                            "MALICIOUS_FILE_SIGNATURE"
                    );
                }
                String pdfAscii = new String(bytes, 0, Math.min(bytes.length, 65536), StandardCharsets.ISO_8859_1);
                String lowerPdf = pdfAscii.toLowerCase(Locale.ROOT);
                if (lowerPdf.contains("/javascript") || lowerPdf.contains("/js ")
                        || lowerPdf.contains("/launch") || lowerPdf.contains("/richmedia")) {
                    throw new BusinessRuleException(
                            "Active script or launch actions inside PDF are blocked.",
                            "MALICIOUS_FILE_CONTENT"
                    );
                }
            }
            case "image/png" -> {
                byte[] pngSig = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
                if (!startsWith(bytes, pngSig)) {
                    throw new BusinessRuleException(
                            "File header failed PNG magic-byte verification.",
                            "MALICIOUS_FILE_SIGNATURE"
                    );
                }
            }
            case "image/jpeg" -> {
                if (bytes.length < 3 || (bytes[0] & 0xFF) != 0xFF
                        || (bytes[1] & 0xFF) != 0xD8 || (bytes[2] & 0xFF) != 0xFF) {
                    throw new BusinessRuleException(
                            "File header failed JPEG magic-byte verification.",
                            "MALICIOUS_FILE_SIGNATURE"
                    );
                }
            }
            case "text/plain", "application/json" -> {
                String text = decodeStrictUtf8(bytes);
                String lower = text.toLowerCase(Locale.ROOT);
                if (lower.contains("<script") || lower.contains("javascript:")
                        || lower.contains("onerror=") || lower.contains("onload=")
                        || lower.contains("<?php") || lower.contains("<html")
                        || lower.contains("<svg")) {
                    throw new BusinessRuleException(
                            "Potentially malicious script or markup payload detected inside text/JSON upload.",
                            "MALICIOUS_FILE_CONTENT"
                    );
                }
                if ("application/json".equals(contentType)) {
                    try {
                        objectMapper.readTree(text);
                    } catch (IOException e) {
                        throw new BusinessRuleException(
                                "Uploaded JSON file is malformed.",
                                "INVALID_JSON_DOCUMENT"
                        );
                    }
                }
            }
            default -> throw new BusinessRuleException("Unsupported content type.", "INVALID_DOCUMENT_TYPE");
        }
    }

    private boolean startsWith(byte[] data, byte[] prefix) {
        if (data.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) {
            if (data[i] != prefix[i]) return false;
        }
        return true;
    }

    private String decodeStrictUtf8(byte[] bytes) {
        for (byte b : bytes) {
            if (b == 0) {
                throw new BusinessRuleException(
                        "Binary null bytes detected inside text/JSON file.",
                        "MALICIOUS_FILE_SIGNATURE"
                );
            }
        }
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes))
                    .toString();
        } catch (CharacterCodingException e) {
            throw new BusinessRuleException(
                    "Invalid UTF-8 encoding detected in uploaded text/JSON file.",
                    "MALICIOUS_FILE_SIGNATURE"
            );
        }
    }

    private LoanDtos.DocumentDto toDto(LoanDocument doc) {
        return new LoanDtos.DocumentDto(
                doc.getId(),
                doc.getApplication().getId(),
                doc.getApplication().getApplicationReference(),
                doc.getDocumentType(),
                doc.getIpfsCid(),
                doc.getOriginalFilename(),
                doc.getContentType(),
                doc.getFileSizeBytes(),
                doc.isPlaceholderCid(),
                doc.getVerificationStatus(),
                doc.getUploadedAt()
        );
    }

    public record RetrievedDocument(String filename, String contentType, byte[] content) {}
}

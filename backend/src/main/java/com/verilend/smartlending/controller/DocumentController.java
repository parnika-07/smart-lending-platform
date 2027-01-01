package com.verilend.smartlending.controller;

import com.verilend.smartlending.dto.ApiResponse;
import com.verilend.smartlending.dto.LoanDtos;
import com.verilend.smartlending.security.AuthenticatedUser;
import com.verilend.smartlending.service.DocumentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/documents")
@Tag(name = "IPFS Document Storage", description = "Upload synthetic borrower documents to IPFS Kubo and retrieve by CID with access checks")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN')")
    @Operation(summary = "Upload a synthetic loan document to IPFS and persist its CID")
    public ResponseEntity<ApiResponse<LoanDtos.DocumentDto>> uploadDocument(
            @RequestParam("applicationId") String applicationId,
            @RequestParam("documentType") String documentType,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Document uploaded and pinned to IPFS",
                        documentService.uploadDocument(applicationId, documentType, file, currentUser)
                ));
    }

    @GetMapping("/{id}/metadata")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Get document metadata and IPFS CID")
    public ResponseEntity<ApiResponse<LoanDtos.DocumentDto>> getMetadata(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Document metadata retrieved",
                documentService.getDocumentMetadata(id, currentUser)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('BORROWER', 'LENDER', 'ADMIN', 'AUDITOR')")
    @Operation(summary = "Retrieve document bytes from IPFS by document ID")
    public ResponseEntity<byte[]> downloadDocument(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        DocumentService.RetrievedDocument doc = documentService.downloadDocument(id, currentUser);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(doc.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + doc.filename() + "\"")
                .body(doc.content());
    }
}

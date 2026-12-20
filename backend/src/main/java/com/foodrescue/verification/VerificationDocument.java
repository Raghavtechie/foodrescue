package com.foodrescue.verification;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "verification_documents")
public class VerificationDocument {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(name = "organization_id")
    private UUID organizationId;

    @Column(name = "doc_type", nullable = false, length = 40)
    private String docType;

    @Column(name = "original_name", nullable = false, length = 200)
    private String originalName;

    @Column(name = "stored_name", nullable = false, length = 80)
    private String storedName;

    @Column(name = "content_type", nullable = false, length = 60)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private Instant uploadedAt = Instant.now();

    protected VerificationDocument() {}

    public VerificationDocument(UUID ownerId, UUID organizationId, String docType, String originalName,
                                String storedName, String contentType, long sizeBytes) {
        this.ownerId = ownerId;
        this.organizationId = organizationId;
        this.docType = docType;
        this.originalName = originalName;
        this.storedName = storedName;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
    }

    public UUID getId() { return id; }
    public UUID getOwnerId() { return ownerId; }
    public UUID getOrganizationId() { return organizationId; }
    public String getDocType() { return docType; }
    public String getOriginalName() { return originalName; }
    public String getStoredName() { return storedName; }
    public String getContentType() { return contentType; }
    public long getSizeBytes() { return sizeBytes; }
    public Instant getUploadedAt() { return uploadedAt; }
}

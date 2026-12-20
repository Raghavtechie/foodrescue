package com.foodrescue.verification;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VerificationDocumentRepository extends JpaRepository<VerificationDocument, UUID> {
    List<VerificationDocument> findByOwnerIdOrderByUploadedAtDesc(UUID ownerId);

    long countByOwnerId(UUID ownerId);
}

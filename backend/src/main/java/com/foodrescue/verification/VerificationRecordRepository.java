package com.foodrescue.verification;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VerificationRecordRepository extends JpaRepository<VerificationRecord, Long> {
    List<VerificationRecord> findBySubjectTypeAndSubjectIdOrderByCreatedAtDesc(
            VerificationRecord.SubjectType type, UUID subjectId);
}

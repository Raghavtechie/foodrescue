package com.foodrescue.audit;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
public class AuditService {

    private final AuditLogRepository repository;

    public AuditService(AuditLogRepository repository) {
        this.repository = repository;
    }

    /** Joins the caller's transaction so the audit entry commits or rolls back with the change it records. */
    @Transactional(propagation = Propagation.REQUIRED)
    public void record(UUID actorId, String action, String entityType, Object entityId, String details) {
        repository.save(new AuditLog(actorId, action, entityType,
                entityId == null ? null : entityId.toString(), details, currentIp()));
    }

    @Transactional(readOnly = true)
    public Page<AuditLog> list(String action, Pageable pageable) {
        return action == null || action.isBlank()
                ? repository.findAllByOrderByCreatedAtDesc(pageable)
                : repository.findByActionOrderByCreatedAtDesc(action, pageable);
    }

    private static String currentIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest req = attrs.getRequest();
            return req.getRemoteAddr();
        }
        return null;
    }
}

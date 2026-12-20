package com.foodrescue.user;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, UUID> {

    @Query("select u from User u where lower(u.email) = lower(:email)")
    Optional<User> findByEmailIgnoreCase(@Param("email") String email);

    @Query("select count(u) > 0 from User u where lower(u.email) = lower(:email)")
    boolean existsByEmailIgnoreCase(@Param("email") String email);

    boolean existsByRole(Role role);

    /** Any administrator other than the public demo's read-only one (see DemoService.EMAIL_DOMAIN). */
    @Query("select count(u) > 0 from User u where u.role = com.foodrescue.user.Role.ADMIN and lower(u.email) not like '%@demo.foodrescue.invalid'")
    boolean existsRealAdmin();

    long countByRole(Role role);

    long countByStatus(UserStatus status);

    @Query("""
            select u from User u
            where (:role is null or u.role = :role)
              and (:status is null or u.status = :status)
              and (:q is null or lower(u.email) like lower(concat('%', cast(:q as string), '%'))
                             or lower(u.fullName) like lower(concat('%', cast(:q as string), '%')))
            """)
    Page<User> search(@Param("role") Role role, @Param("status") UserStatus status,
                      @Param("q") String q, Pageable pageable);
}

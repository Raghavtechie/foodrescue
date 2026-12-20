package com.foodrescue.auth;

import com.foodrescue.user.Role;
import java.util.UUID;

/** The authenticated principal placed in the SecurityContext. */
public record AuthUser(UUID id, String email, Role role, boolean emailVerified) {}

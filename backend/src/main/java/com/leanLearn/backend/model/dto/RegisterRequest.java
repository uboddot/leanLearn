package com.leanLearn.backend.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Credentials of a new user plus the shared registration code. Password max is 72 because bcrypt ignores longer input.
 * The code has no format constraint, because Spring logs the rejected value of a failed one.
 */
public record RegisterRequest(
        @NotBlank @Size(min = 3, max = 50) String username,
        @NotBlank @Size(min = 8, max = 72) String password,
        @NotNull String registrationCode) {

    /** Leaves out the password and the code, so neither ends up in a log. */
    @Override
    public String toString() {
        return "RegisterRequest[username=" + username + "]";
    }
}

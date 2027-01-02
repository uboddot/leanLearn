package com.leanLearn.backend.model.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.entity.AppUser;

@Schema(description = "A logged in user")
public record UserDTO(
        @Schema(example = "3f2b0c9e-8d1a-4c55-9a1e-2f6d7b8c9d0e")
        String id,
        @Schema(example = "anna")
        String username,
        @Schema(description = "Whether the user may use features backed by an LLM, e.g. guessing the dictionary "
                + "form of words that have no dictionary entry")
        boolean usesAiFeatures,
        @Schema(description = "Whether practicing on a phone uses focus mode, answering cards by swiping")
        boolean focusMode,
        @Schema(description = "Whether this is the admin account, which may use /api/admin")
        boolean admin) {

    public static UserDTO from(AppUser user) {
        return new UserDTO(user.getId(), user.getUsername(), user.usesAiFeatures(), user.isFocusMode(),
                user.isAdmin());
    }
}

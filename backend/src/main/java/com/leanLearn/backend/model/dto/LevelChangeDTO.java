package com.leanLearn.backend.model.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

import com.leanLearn.backend.model.entity.LevelChange;

@Schema(description = "A level a word got: level 1 when it was added, then every change from practicing")
public record LevelChangeDTO(
        @Schema(description = "Id of the word") String vociId,
        @Schema(description = "The new level", minimum = "1", maximum = "4") int level,
        @Schema(description = "When the word got this level") Instant changedAt) {

    public static LevelChangeDTO from(LevelChange change) {
        return new LevelChangeDTO(change.getVociId(), change.getLevel(), change.getChangedAt());
    }
}

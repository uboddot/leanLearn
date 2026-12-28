package com.leanLearn.backend.model.dto;

import java.util.Set;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import com.leanLearn.backend.model.entity.Practicable;

@Schema(description = "Which of the user's words a practice sentence may use")
public record SentenceRequest(
        @Schema(description = "Language code of the words", example = "fi")
        @NotNull @Pattern(regexp = "[a-z]{2,3}") String lang,
        @ArraySchema(arraySchema = @Schema(description = "Levels of the words to use, 1 (unknown) to 4 (well practiced)",
                example = "[1, 2, 3, 4]"))
        @NotEmpty Set<@NotNull @Min(Practicable.MIN_LEVEL) @Max(Practicable.MAX_LEVEL) Integer> levels) {
}

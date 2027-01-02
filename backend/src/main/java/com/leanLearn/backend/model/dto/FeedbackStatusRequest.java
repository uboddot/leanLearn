package com.leanLearn.backend.model.dto;

import com.leanLearn.backend.model.FeedbackStatus;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

@Schema(description = "The new status of a feedback")
public record FeedbackStatusRequest(@NotNull FeedbackStatus status) {
}

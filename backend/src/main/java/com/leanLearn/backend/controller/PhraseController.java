package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.PhraseDTO;
import com.leanLearn.backend.model.dto.PhraseRequest;
import com.leanLearn.backend.model.dto.PracticeRequest;
import com.leanLearn.backend.services.PhraseService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/phrases")
@Tag(name = "Phrases", description = "Phrases of the logged in user: a sentence with its translation, or a scene (a "
        + "short dialogue of several lines with speakers) practised as one unit. Each has a level from 1 (unknown) "
        + "to 4 (well practiced), like a word.")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class PhraseController {

    private static final String INVALID = "There is no line or more than 30, a line has a blank text or translation, "
            + "some lines have a speaker and others not, there are more than 10 tags or a tag is blank or has a comma, "
            + "or a value is too long";

    private final PhraseService phraseService;

    public PhraseController(PhraseService phraseService) {
        this.phraseService = phraseService;
    }

    @GetMapping
    @Operation(summary = "Get my phrases", description = "Returns the phrases and scenes of the logged in user, newest "
            + "first")
    @ApiResponse(responseCode = "200", description = "List of phrases",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = PhraseDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<PhraseDTO> getAll(@Parameter(hidden = true) @AuthenticationPrincipal String userId) {
        return phraseService.getAll(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a phrase", description = "Creates a phrase for the logged in user at level 1, with its "
            + "lines in the given order. A plain phrase has one line without speaker; a scene has a title and a "
            + "speaker on every line.")
    @ApiResponse(responseCode = "201", description = "Phrase created",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = PhraseDTO.class)))
    @ApiResponse(responseCode = "400", description = INVALID, content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public PhraseDTO create(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody PhraseRequest request) {
        return phraseService.create(userId, request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Edit a phrase",
            description = "Replaces the title, lines and tags of the phrase with the given id; a missing title clears "
                    + "it. The lines are stored in the given order, so this also reorders them. Its level stays.")
    @ApiResponse(responseCode = "200", description = "The edited phrase",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = PhraseDTO.class)))
    @ApiResponse(responseCode = "400", description = INVALID, content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no phrase with this id", content = @Content)
    public PhraseDTO update(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the phrase") @PathVariable String id,
            @Valid @RequestBody PhraseRequest request) {
        return phraseService.update(userId, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a phrase", description = "Deletes the phrase with the given id and its level history")
    @ApiResponse(responseCode = "204", description = "Phrase deleted", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no phrase with this id", content = @Content)
    public void delete(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the phrase") @PathVariable String id) {
        phraseService.delete(userId, id);
    }

    @PostMapping("/{id}/practice")
    @Operation(summary = "Answer a practiced phrase",
            description = "Applies to the phrase as a whole, also to every line of a scene. KNOWN moves it up one "
                    + "level (at most 4), STAY keeps its level, RESET puts it back to level 1. KNOWN and RESET also "
                    + "set levelChangedAt to now.")
    @ApiResponse(responseCode = "200", description = "The phrase with its new level",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = PhraseDTO.class)))
    @ApiResponse(responseCode = "400", description = "Result is missing or unknown", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no phrase with this id", content = @Content)
    public PhraseDTO practice(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the phrase") @PathVariable String id,
            @Valid @RequestBody PracticeRequest request) {
        return phraseService.practice(userId, id, request.result());
    }
}

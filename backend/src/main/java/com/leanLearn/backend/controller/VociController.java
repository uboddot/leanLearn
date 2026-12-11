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
import com.leanLearn.backend.model.LevelChangeDTO;
import com.leanLearn.backend.model.PracticeRequest;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.model.VociRequest;
import com.leanLearn.backend.services.VociService;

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
@RequestMapping("/api/voci")
@Tag(name = "Voci", description = "Vocabulary words of the logged in user, each with a level from 1 (unknown) "
        + "to 4 (well practiced)")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class VociController {

    private final VociService vociService;

    public VociController(VociService vociService) {
        this.vociService = vociService;
    }

    @GetMapping
    @Operation(summary = "Get my words", description = "Returns the words of the logged in user, sorted by word")
    @ApiResponse(responseCode = "200", description = "List of words",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = VociDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<VociDTO> getAll(@Parameter(hidden = true) @AuthenticationPrincipal String userId) {
        return vociService.getAll(userId);
    }

    @GetMapping("/level-changes")
    @Operation(summary = "Get the level history of my words",
            description = "Returns every level the logged in user's words got, oldest first: level 1 when a word "
                    + "was added, then each change from practicing. Deleted words are not included.")
    @ApiResponse(responseCode = "200", description = "List of level changes",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = LevelChangeDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<LevelChangeDTO> getLevelChanges(@Parameter(hidden = true) @AuthenticationPrincipal String userId) {
        return vociService.getLevelChanges(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a word", description = "Creates a word for the logged in user at level 1, with its "
            + "translations in the given order")
    @ApiResponse(responseCode = "201", description = "Word created",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "Original is blank, there is no translation or more than 20, "
            + "a translation is blank, a label has a comma, the grammar is out of range, or a value is too long",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public VociDTO create(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody VociRequest request) {
        return vociService.create(userId, request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Edit a word",
            description = "Replaces the original, part of speech, IPA, grammar, translations and examples of the "
                    + "word with the given id; a missing IPA or grammar clears it. The translations are stored in the "
                    + "given order, so this also reorders them. Its level stays.")
    @ApiResponse(responseCode = "200", description = "The edited word",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "Original is blank, there is no translation or more than 20, "
            + "a translation is blank, a label has a comma, the grammar is out of range, or a value is too long",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with this id", content = @Content)
    public VociDTO update(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the word") @PathVariable String id,
            @Valid @RequestBody VociRequest request) {
        return vociService.update(userId, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a word", description = "Deletes the word with the given id")
    @ApiResponse(responseCode = "204", description = "Word deleted", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with this id", content = @Content)
    public void delete(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the word") @PathVariable String id) {
        vociService.delete(userId, id);
    }

    @PostMapping("/{id}/practice")
    @Operation(summary = "Answer a practiced word",
            description = "KNOWN moves the word up one level (at most 4), STAY keeps its level, RESET puts it "
                    + "back to level 1. KNOWN and RESET also set levelChangedAt to now.")
    @ApiResponse(responseCode = "200", description = "The word with its new level",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "Result is missing or unknown", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with this id", content = @Content)
    public VociDTO practice(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the word") @PathVariable String id,
            @Valid @RequestBody PracticeRequest request) {
        return vociService.practice(userId, id, request.result());
    }
}

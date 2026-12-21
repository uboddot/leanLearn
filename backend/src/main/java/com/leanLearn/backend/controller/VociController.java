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
import com.leanLearn.backend.model.dto.LevelChangeDTO;
import com.leanLearn.backend.model.dto.MergeRequest;
import com.leanLearn.backend.model.dto.NewExampleRequest;
import com.leanLearn.backend.model.dto.PracticeRequest;
import com.leanLearn.backend.model.dto.SplitDTO;
import com.leanLearn.backend.model.dto.SplitRequest;
import com.leanLearn.backend.model.dto.VociDTO;
import com.leanLearn.backend.model.dto.VociRequest;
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
            + "a translation is blank, a label has a comma, the grammar is out of range, there are more than 10 "
            + "tags or a tag is blank or has a comma, or a value is too long",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public VociDTO create(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody VociRequest request) {
        return vociService.create(userId, request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Edit a word",
            description = "Replaces the original, part of speech, IPA, grammar, translations and examples of the "
                    + "word with the given id; a missing IPA or grammar clears it, and the tags replace its tags. The "
                    + "translations are stored in the given order, so this also reorders them. Its level stays.")
    @ApiResponse(responseCode = "200", description = "The edited word",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "Original is blank, there is no translation or more than 20, "
            + "a translation is blank, a label has a comma, the grammar is out of range, there are more than 10 "
            + "tags or a tag is blank or has a comma, or a value is too long",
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

    @PostMapping("/{id}/split")
    @Operation(summary = "Split a word into two senses",
            description = "Moves the translations at the given positions to a new sense of the word, which is "
                    + "practised on its own. It gets the same original, part of speech, IPA, grammar, tags and level, "
                    + "the moved translations in their order, no examples and the last sense position.")
    @ApiResponse(responseCode = "200", description = "The word with the translations that stayed, and the new sense",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = SplitDTO.class)))
    @ApiResponse(responseCode = "400", description = "No positions, more than 20, a position without a translation, "
            + "or all translations would move", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with this id", content = @Content)
    public SplitDTO split(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the word") @PathVariable String id,
            @Valid @RequestBody SplitRequest request) {
        return vociService.split(userId, id, request.positions());
    }

    @PostMapping("/{id}/merge")
    @Operation(summary = "Merge two senses of a word",
            description = "Appends the translations and example sentences of the other sense that the word lacks, "
                    + "adds its tags, then deletes the other sense with its level history. The word keeps its level.")
    @ApiResponse(responseCode = "200", description = "The merged word",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "otherId is missing or the word itself, the words have "
            + "different originals, or together they have more than 20 translations or examples or 10 tags",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with one of the ids", content = @Content)
    public VociDTO merge(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the word that stays") @PathVariable String id,
            @Valid @RequestBody MergeRequest request) {
        return vociService.merge(userId, id, request.otherId());
    }

    @PostMapping("/{id}/examples")
    @Operation(summary = "Add an example sentence to a word",
            description = "Appends the sentence to the word's example sentences; one the word has already is not "
                    + "added twice. Nothing else of the word changes.")
    @ApiResponse(responseCode = "200", description = "The word with its example sentences",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "The sentence is blank or longer than 500 characters, or the "
            + "word has 20 examples already", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with this id", content = @Content)
    public VociDTO addExample(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Id of the word") @PathVariable String id,
            @Valid @RequestBody NewExampleRequest request) {
        return vociService.addExample(userId, id, request.sentence());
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

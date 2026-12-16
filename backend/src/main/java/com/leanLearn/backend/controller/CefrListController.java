package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.CefrImportDTO;
import com.leanLearn.backend.model.CefrImportRequest;
import com.leanLearn.backend.model.CefrLevelDTO;
import com.leanLearn.backend.model.CefrWordDTO;
import com.leanLearn.backend.services.CefrImportService;
import com.leanLearn.backend.services.CefrWordService;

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
@RequestMapping("/api/cefr-lists")
@Tag(name = "CEFR lists", description = "Ready-made Finnish word lists by CEFR level, the same for all users. "
        + "A1 and A2 come from the CEFR-J Wordlist 1.5 (Yukio Tono, Tokyo University of Foreign Studies).")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class CefrListController {

    private final CefrWordService cefrWordService;
    private final CefrImportService cefrImportService;

    public CefrListController(CefrWordService cefrWordService, CefrImportService cefrImportService) {
        this.cefrWordService = cefrWordService;
        this.cefrImportService = cefrImportService;
    }

    @GetMapping
    @Operation(summary = "Get the levels", description = "Returns the CEFR levels that have a word list, with how "
            + "many words each has, A1 first")
    @ApiResponse(responseCode = "200", description = "List of levels",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = CefrLevelDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<CefrLevelDTO> levels() {
        return cefrWordService.levels();
    }

    @GetMapping("/{level}")
    @Operation(summary = "Get the word list of a level", description = "Returns the words of a CEFR level in the "
            + "list's order; empty for a level without a list")
    @ApiResponse(responseCode = "200", description = "The words of the level",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = CefrWordDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<CefrWordDTO> words(
            @Parameter(description = "The CEFR level", example = "A1") @PathVariable String level) {
        return cefrWordService.words(level);
    }

    @PostMapping("/{level}/import")
    @Operation(summary = "Add list words to my words", description = "Adds the next words of a CEFR level's list "
            + "that the logged in user does not have yet, in the list's order, at level 1 and tagged with the level "
            + "(e.g. a1). A word counts as one the user has when its original (case ignored) and part of speech are "
            + "the same; a word of the user without a part of speech matches any. Such a word is not added again "
            + "but filled in with what the list knows and it does not: part of speech, pronunciation, grammar "
            + "values, translations and the level's tag. Its level and examples stay. Fewer words than asked are "
            + "added only at the end of the list.")
    @ApiResponse(responseCode = "200", description = "How many words were added and filled in; both 0 for a "
            + "level without a list",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = CefrImportDTO.class)))
    @ApiResponse(responseCode = "400", description = "The count is below 1 or above 200", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public CefrImportDTO importWords(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "The CEFR level", example = "A1") @PathVariable String level,
            @Valid @RequestBody CefrImportRequest request) {
        return cefrImportService.importWords(userId, level, request.count());
    }
}

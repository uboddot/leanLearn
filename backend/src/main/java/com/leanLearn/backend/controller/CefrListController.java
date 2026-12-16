package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.CefrLevelDTO;
import com.leanLearn.backend.model.CefrWordDTO;
import com.leanLearn.backend.services.CefrWordService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/cefr-lists")
@Tag(name = "CEFR lists", description = "Ready-made Finnish word lists by CEFR level, the same for all users. "
        + "A1 and A2 come from the CEFR-J Wordlist 1.5 (Yukio Tono, Tokyo University of Foreign Studies).")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class CefrListController {

    private final CefrWordService cefrWordService;

    public CefrListController(CefrWordService cefrWordService) {
        this.cefrWordService = cefrWordService;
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
}

package com.leanLearn.backend.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.ExampleDTO;
import com.leanLearn.backend.model.dto.ExampleRequest;
import com.leanLearn.backend.model.dto.SentenceDTO;
import com.leanLearn.backend.model.dto.SentenceRequest;
import com.leanLearn.backend.services.SentenceService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/sentences")
@Tag(name = "Sentences", description = "Practice sentences the LLM writes from the words of the logged in user")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class SentenceController {

    private final SentenceService sentenceService;

    public SentenceController(SentenceService sentenceService) {
        this.sentenceService = sentenceService;
    }

    @PostMapping
    @Operation(summary = "Write a practice sentence",
            description = "The LLM writes a short sentence from a random pick of the user's words at the given "
                    + "levels, with its English translation. Only for users with AI features; each call counts "
                    + "against the user's daily LLM limit.")
    @ApiResponse(responseCode = "200", description = "A new sentence",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = SentenceDTO.class)))
    @ApiResponse(responseCode = "400", description = "Language or levels are missing or invalid", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "403", description = "AI features are not enabled for the user", content = @Content)
    @ApiResponse(responseCode = "422", description = "The user has no words at these levels", content = @Content)
    @ApiResponse(responseCode = "429", description = "The user's LLM requests for today are used up",
            content = @Content)
    @ApiResponse(responseCode = "502", description = "The LLM failed or gave no usable sentence", content = @Content)
    @ApiResponse(responseCode = "503", description = "No LLM is configured", content = @Content)
    public SentenceDTO generate(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody SentenceRequest request) {
        return sentenceService.generate(userId, request.lang(), request.levels());
    }

    @PostMapping("/example")
    @Operation(summary = "Suggest an example sentence for a word",
            description = "The LLM writes a short example sentence that uses one of the user's words in the "
                    + "meaning of its translations, in contrast to the word's other senses (words with the same "
                    + "original), so practice can tell them apart. The sentence is not saved. Only for users with AI "
                    + "features; each call counts against the user's daily LLM limit.")
    @ApiResponse(responseCode = "200", description = "A suggested sentence with its translation",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = ExampleDTO.class)))
    @ApiResponse(responseCode = "400", description = "Language or word id is missing or invalid", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "403", description = "AI features are not enabled for the user", content = @Content)
    @ApiResponse(responseCode = "404", description = "The user has no word with this id", content = @Content)
    @ApiResponse(responseCode = "429", description = "The user's LLM requests for today are used up",
            content = @Content)
    @ApiResponse(responseCode = "502", description = "The LLM failed or gave no usable sentence", content = @Content)
    @ApiResponse(responseCode = "503", description = "No LLM is configured", content = @Content)
    public ExampleDTO suggestExample(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody ExampleRequest request) {
        return sentenceService.suggestExample(userId, request.lang(), request.vociId());
    }
}

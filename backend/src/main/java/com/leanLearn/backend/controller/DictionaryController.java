package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.DictionaryEntryDTO;
import com.leanLearn.backend.model.dto.TranslationGroupDTO;
import com.leanLearn.backend.model.dto.WordFormsDTO;
import com.leanLearn.backend.services.AuthService;
import com.leanLearn.backend.services.DictionaryService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/dictionary")
@Tag(name = "Dictionary", description = "Word lookup with English meanings, data from Wiktionary")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class DictionaryController {

    private final DictionaryService dictionaryService;
    private final AuthService authService;

    public DictionaryController(DictionaryService dictionaryService, AuthService authService) {
        this.dictionaryService = dictionaryService;
        this.authService = authService;
    }

    @GetMapping("/{lang}/{word}")
    @Operation(summary = "Look up a word",
            description = "Resolves an inflected word to its dictionary form and returns its English meanings, "
                    + "e.g. fi/taloon gives the illative singular of talo (house). For users with AI features, an LLM "
                    + "guesses the dictionary form of words without an entry of their own (e.g. fi/hassulta); a guess "
                    + "counts only if the word is one of its forms, and counts against the user's daily LLM limit. "
                    + "Each meaning is split into a short translation, its note and usage labels. Each entry has the "
                    + "lemma's IPA and, for Finnish, its grammar (Kotus type, verb group, stem and past participle, "
                    + "or genitive, partitive and plural partitive); both are null if unknown. Results are cached.")
    @ApiResponse(responseCode = "200", description = "Matching entries; empty if the word is unknown",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = DictionaryEntryDTO.class))))
    @ApiResponse(responseCode = "400", description = "Invalid language code or word", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "502", description = "The dictionary source is unavailable", content = @Content)
    public List<DictionaryEntryDTO> lookup(
            @Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Parameter(description = "Language code of the word", example = "fi")
            @PathVariable @Pattern(regexp = "[a-z]{2,3}") String lang,
            @Parameter(description = "The word, inflected or not", example = "taloon")
            @PathVariable @NotBlank @Size(max = 100) String word) {
        String guessingUserId = authService.me(userId).usesAiFeatures() ? userId : null;
        return dictionaryService.lookup(lang, word.strip(), guessingUserId);
    }

    @GetMapping("/{lang}/{word}/forms")
    @Operation(summary = "Get the forms of a word",
            description = "Returns the declension or conjugation table of a dictionary form, e.g. fi/talo gives all "
                    + "cases of talo (house) in singular and plural. Look up an inflected word first to get its "
                    + "dictionary form. Results are cached.")
    @ApiResponse(responseCode = "200", description = "One entry per part of speech; empty if the word is unknown",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = WordFormsDTO.class))))
    @ApiResponse(responseCode = "400", description = "Invalid language code or word", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "502", description = "The dictionary source is unavailable", content = @Content)
    public List<WordFormsDTO> forms(
            @Parameter(description = "Language code of the word", example = "fi")
            @PathVariable @Pattern(regexp = "[a-z]{2,3}") String lang,
            @Parameter(description = "The dictionary form of the word", example = "talo")
            @PathVariable @NotBlank @Size(max = 100) String word) {
        return dictionaryService.forms(lang, word.strip());
    }

    @GetMapping("/{source}/{word}/translations/{target}")
    @Operation(summary = "Translate a word",
            description = "Returns the translations of a word into another language from its Wiktionary entry, "
                    + "grouped by part of speech and sense, e.g. en/house/translations/fi gives talo for the sense "
                    + "\"human abode\". Look up a translation to get its meanings and forms. The translations are "
                    + "only into Finnish, the language the app teaches. Results are cached.")
    @ApiResponse(responseCode = "200",
            description = "One group per part of speech and sense; empty if the word or its translations are unknown",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = TranslationGroupDTO.class))))
    @ApiResponse(responseCode = "400", description = "Invalid language code or word", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "502", description = "The dictionary source is unavailable", content = @Content)
    public List<TranslationGroupDTO> translations(
            @Parameter(description = "Language code of the word", example = "en")
            @PathVariable @Pattern(regexp = "[a-z]{2,3}") String source,
            @Parameter(description = "The dictionary form of the word", example = "house")
            @PathVariable @NotBlank @Size(max = 100) String word,
            // one target only, so a word cannot fill the cache once per language of its translation table
            @Parameter(description = "Language code of the translations; only fi", example = "fi")
            @PathVariable @Pattern(regexp = "fi") String target) {
        return dictionaryService.translations(source, target, word.strip());
    }
}

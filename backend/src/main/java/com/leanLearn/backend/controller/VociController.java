package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.CreateVociRequest;
import com.leanLearn.backend.model.VociDTO;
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
@Tag(name = "Voci", description = "Vocabulary words")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class VociController {

    private final VociService vociService;

    public VociController(VociService vociService) {
        this.vociService = vociService;
    }

    @GetMapping
    @Operation(summary = "Get all words", description = "Returns all vocabulary words with their translation")
    @ApiResponse(responseCode = "200", description = "List of words",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = VociDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<VociDTO> getAll() {
        return vociService.getAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Add a word", description = "Creates a vocabulary word with its translation")
    @ApiResponse(responseCode = "201", description = "Word created",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = VociDTO.class)))
    @ApiResponse(responseCode = "400", description = "Original or translation is blank or too long",
            content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public VociDTO create(@Valid @RequestBody CreateVociRequest request) {
        return vociService.create(request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a word", description = "Deletes the vocabulary word with the given id")
    @ApiResponse(responseCode = "204", description = "Word deleted", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    @ApiResponse(responseCode = "404", description = "No word with this id", content = @Content)
    public void delete(@Parameter(description = "Id of the word") @PathVariable String id) {
        vociService.delete(id);
    }
}

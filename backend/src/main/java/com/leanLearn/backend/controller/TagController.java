package com.leanLearn.backend.controller;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.TagDTO;
import com.leanLearn.backend.services.TagService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/tags")
@Tag(name = "Tags", description = "Topics such as food or work that the logged in user gives their words and phrases. "
        + "They are set with the word or phrase; a tag exists while one has it.")
@SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
public class TagController {

    private final TagService tagService;

    public TagController(TagService tagService) {
        this.tagService = tagService;
    }

    @GetMapping
    @Operation(summary = "Get my tags", description = "Returns every tag of the logged in user's words and phrases "
            + "with how many words and phrases have it, sorted by name. For suggestions and filters.")
    @ApiResponse(responseCode = "200", description = "List of tags",
            content = @Content(mediaType = "application/json",
                    array = @ArraySchema(schema = @Schema(implementation = TagDTO.class))))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public List<TagDTO> getAll(@Parameter(hidden = true) @AuthenticationPrincipal String userId) {
        return tagService.getAll(userId);
    }
}

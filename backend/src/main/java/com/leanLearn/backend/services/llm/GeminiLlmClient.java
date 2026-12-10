package com.leanLearn.backend.services.llm;

import java.util.List;
import java.util.Optional;

import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * {@link LlmClient} backed by the Google Gemini API ({@code generateContent}). The {@link RestClient} carries the
 * base URL and the API key header, see {@link com.leanLearn.backend.config.LlmConfig}.
 */
public class GeminiLlmClient implements LlmClient {

    private static final String JSON = MediaType.APPLICATION_JSON_VALUE;

    private final RestClient restClient;
    private final String model;
    private final JsonMapper jsonMapper;
    private final int maxOutputTokens;

    /**
     * Creates the client.
     *
     * @param geminiRestClient client with the base URL and the API key header
     * @param model model name without the {@code models/} prefix
     * @param jsonMapper maps the JSON answers
     * @param maxOutputTokens upper bound of billed output tokens per request, so a prompt injected through the input
     *        cannot make the model write at length
     */
    public GeminiLlmClient(RestClient geminiRestClient, String model, JsonMapper jsonMapper, int maxOutputTokens) {
        this.restClient = geminiRestClient;
        this.model = model;
        this.jsonMapper = jsonMapper;
        this.maxOutputTokens = maxOutputTokens;
    }

    @Override
    public <T> T generateJson(String instructions, String input, Class<T> type) {
        GenerateRequest request = new GenerateRequest(
                new Content(null, List.of(new Part(instructions))),
                List.of(new Content("user", List.of(new Part(input)))),
                new GenerationConfig(JSON, maxOutputTokens));
        GenerateResponse response;
        try {
            response = restClient.post()
                    .uri("/v1beta/models/{model}:generateContent", model)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(GenerateResponse.class);
        } catch (RestClientException e) {
            // e.g. "403 Forbidden: {error body}" or an I/O error; the API key is a header, never in the message
            throw new LlmException("Gemini request failed: " + e.getMessage(), e);
        }
        String text = textOf(response).orElseThrow(() -> new LlmException("Gemini answered without text"));
        T answer;
        try {
            answer = jsonMapper.readValue(text, type);
        } catch (JacksonException e) {
            throw new LlmException("Gemini answered with unexpected JSON", e);
        }
        if (answer == null) {
            throw new LlmException("Gemini answered with null");
        }
        return answer;
    }

    private static Optional<String> textOf(GenerateResponse response) {
        return Optional.ofNullable(response)
                .map(GenerateResponse::candidates)
                .flatMap(candidates -> candidates.stream().findFirst())
                .map(Candidate::content)
                .map(Content::parts)
                .flatMap(parts -> parts.stream().findFirst())
                .map(Part::text)
                .filter(text -> !text.isBlank());
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private record GenerateRequest(Content systemInstruction, List<Content> contents,
                                   GenerationConfig generationConfig) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Content(String role, List<Part> parts) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Part(String text) {
    }

    private record GenerationConfig(String responseMimeType, int maxOutputTokens) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record GenerateResponse(List<Candidate> candidates) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Candidate(Content content) {
    }
}

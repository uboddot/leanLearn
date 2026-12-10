package com.leanLearn.backend.config;

import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import com.leanLearn.backend.services.llm.DisabledLlmClient;
import com.leanLearn.backend.services.llm.GeminiLlmClient;
import com.leanLearn.backend.services.llm.LlmClient;

import tools.jackson.databind.json.JsonMapper;

/**
 * Picks the {@link LlmClient} from {@code app.llm.provider}: {@code gemini} or {@code none}. Without an API key LLM
 * features are off and the app runs as before.
 */
@Configuration
public class LlmConfig {

    private static final Logger LOG = LoggerFactory.getLogger(LlmConfig.class);

    /**
     * The LLM used by all LLM features.
     *
     * @param provider {@code gemini} or {@code none}
     * @param timeout connect and read timeout of a request
     * @param maxOutputTokens upper bound of billed output tokens per request
     * @param geminiBaseUrl base URL of the Gemini API
     * @param geminiModel Gemini model without the {@code models/} prefix, e.g. {@code gemini-3.5-flash-lite}
     * @param geminiApiKey Gemini API key; blank switches LLM features off
     * @param jsonMapper maps the model's JSON answers
     * @return the configured client, or a disabled one
     */
    @Bean
    public LlmClient llmClient(@Value("${app.llm.provider}") String provider,
                               @Value("${app.llm.timeout}") Duration timeout,
                               @Value("${app.llm.max-output-tokens}") int maxOutputTokens,
                               @Value("${app.llm.gemini.base-url}") String geminiBaseUrl,
                               @Value("${app.llm.gemini.model}") String geminiModel,
                               @Value("${app.llm.gemini.api-key}") String geminiApiKey,
                               JsonMapper jsonMapper) {
        return switch (provider) {
            case "none" -> disabled("app.llm.provider is none");
            case "gemini" -> geminiApiKey.isBlank()
                    ? disabled("GEMINI_API_KEY is not set")
                    : gemini(geminiBaseUrl, geminiModel, geminiApiKey, timeout, maxOutputTokens, jsonMapper);
            default -> throw new IllegalStateException("Unknown app.llm.provider: " + provider);
        };
    }

    private static LlmClient gemini(String baseUrl, String model, String apiKey, Duration timeout, int maxOutputTokens,
                                    JsonMapper jsonMapper) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(timeout);
        requestFactory.setReadTimeout(timeout);
        RestClient restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .defaultHeader("x-goog-api-key", apiKey)
                .build();
        LOG.info("LLM features use Gemini ({})", model);
        return new GeminiLlmClient(restClient, model, jsonMapper, maxOutputTokens);
    }

    private static LlmClient disabled(String reason) {
        LOG.info("LLM features are off: {}", reason);
        return new DisabledLlmClient();
    }
}

package com.leanLearn.backend.services.llm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withTooManyRequests;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import tools.jackson.databind.json.JsonMapper;

class GeminiLlmClientTest {

    static final String BASE = "https://gemini.test";
    static final String URL = BASE + "/v1beta/models/test-model:generateContent";

    record Answer(List<String> lemmas) {
    }

    private MockRestServiceServer server;
    private GeminiLlmClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE).defaultHeader("x-goog-api-key", "k");
        server = MockRestServiceServer.bindTo(builder).build();
        client = new GeminiLlmClient(builder.build(), "test-model", JsonMapper.builder().build(), 256);
    }

    private static String answering(String text) {
        return """
                {"candidates":[{"content":{"role":"model","parts":[{"text":%s}]},"finishReason":"STOP"}],
                "usageMetadata":{"totalTokenCount":42}}
                """.formatted(JsonMapper.builder().build().writeValueAsString(text));
    }

    @Test
    void sendsInstructionsAndInputAndMapsTheJsonAnswer() {
        server.expect(requestTo(URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "k"))
                .andExpect(content().json("""
                        {"systemInstruction":{"parts":[{"text":"find lemmas"}]},
                        "contents":[{"role":"user","parts":[{"text":"hassulta"}]}],
                        "generationConfig":{"responseMimeType":"application/json","maxOutputTokens":256}}
                        """, true))
                .andRespond(withSuccess(answering("{\"lemmas\":[\"hassu\"]}"), MediaType.APPLICATION_JSON));

        Answer answer = client.generateJson("find lemmas", "hassulta", Answer.class);

        assertThat(answer).isEqualTo(new Answer(List.of("hassu")));
        server.verify();
    }

    @Test
    void failsOnUpstreamErrors() {
        server.expect(requestTo(URL)).andRespond(withServerError());

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class))
                .isInstanceOf(LlmException.class)
                .hasMessageContaining("500");
    }

    @Test
    void failsWhenRateLimited() {
        server.expect(requestTo(URL)).andRespond(withTooManyRequests());

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void failsOnAnswerThatIsNotJson() {
        server.expect(requestTo(URL)).andRespond(withSuccess(answering("hassu"), MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void failsOnNullAnswer() {
        server.expect(requestTo(URL)).andRespond(withSuccess(answering("null"), MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void failsWithoutCandidates() {
        server.expect(requestTo(URL)).andRespond(withSuccess("""
                {"promptFeedback":{"blockReason":"SAFETY"}}
                """, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void disabledClientIsUnavailableAndFails() {
        DisabledLlmClient disabled = new DisabledLlmClient();

        assertThat(disabled.isAvailable()).isFalse();
        assertThatThrownBy(() -> disabled.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }
}

package com.leanLearn.backend.services.llm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.function.Function;

import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;

class SpringAiLlmClientTest {

    record Answer(List<String> lemmas) {
    }

    /** The prompt the model received, to check what the client sent. */
    private Prompt sent;

    /** A client whose model answers every prompt with {@code model}'s result; no network, no Mockito. */
    private SpringAiLlmClient clientAnswering(Function<Prompt, ChatResponse> model) {
        ChatModel chatModel = prompt -> {
            sent = prompt;
            return model.apply(prompt);
        };
        return new SpringAiLlmClient(ChatClient.create(chatModel));
    }

    private static ChatResponse answer(String text) {
        return new ChatResponse(List.of(new Generation(new AssistantMessage(text))));
    }

    @Test
    void sendsInstructionsAsSystemAndInputAsUserMessageAndMapsTheJsonAnswer() {
        SpringAiLlmClient client = clientAnswering(prompt -> answer("{\"lemmas\":[\"hassu\"]}"));

        Answer answer = client.generateJson("find lemmas", "hassulta", Answer.class);

        assertThat(answer).isEqualTo(new Answer(List.of("hassu")));
        assertThat(sent.getSystemMessage().getText()).isEqualTo("find lemmas");
        // .entity(...) appends Spring AI's format instructions after the input
        assertThat(sent.getUserMessage().getText()).startsWith("hassulta");
    }

    @Test
    void failsWhenTheModelFails() {
        SpringAiLlmClient client = clientAnswering(prompt -> {
            throw new IllegalStateException("503 Service Unavailable");
        });

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class))
                .isInstanceOf(LlmException.class)
                .hasMessageContaining("503");
    }

    @Test
    void failsOnAnswerThatIsNotJson() {
        SpringAiLlmClient client = clientAnswering(prompt -> answer("hassu"));

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void failsOnNullAnswer() {
        SpringAiLlmClient client = clientAnswering(prompt -> answer("null"));

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void failsWithoutGenerations() {
        // e.g. Gemini blocked the prompt for safety and returned no candidates
        SpringAiLlmClient client = clientAnswering(prompt -> new ChatResponse(List.of()));

        assertThatThrownBy(() -> client.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }

    @Test
    void clientWithoutChatClientIsUnavailableAndFails() {
        SpringAiLlmClient disabled = new SpringAiLlmClient((ChatClient) null);

        assertThat(disabled.isAvailable()).isFalse();
        assertThatThrownBy(() -> disabled.generateJson("i", "w", Answer.class)).isInstanceOf(LlmException.class);
    }
}

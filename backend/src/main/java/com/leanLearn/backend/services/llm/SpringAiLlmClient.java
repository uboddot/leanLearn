package com.leanLearn.backend.services.llm;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.jspecify.annotations.Nullable;

/**
 * {@link LlmClient} backed by Spring AI's {@link ChatClient}. The model and its
 * options come from the
 * {@code spring.ai.*} properties. Without a chat model
 * ({@code spring.ai.model.chat: none}) or without an API key
 * LLM features are off and the app runs as before.
 */
@Service
public class SpringAiLlmClient implements LlmClient {

    private static final Logger LOG = LoggerFactory.getLogger(SpringAiLlmClient.class);

    /** {@code null} if LLM features are off. */
    private final @Nullable ChatClient chatClient;

    /**
     * Creates the client from the auto-configured {@link ChatClient.Builder}.
     *
     * @param builder the builder Spring AI configures for the chat model; missing
     *                if no chat model is configured
     * @param apiKey  Gemini API key; blank switches LLM features off
     */
    @Autowired
    public SpringAiLlmClient(ObjectProvider<ChatClient.Builder> builder,
            @Value("${spring.ai.google.genai.api-key:}") String apiKey) {
        this(chatClientOrNull(builder.getIfAvailable(), apiKey));
    }

    /**
     * Creates the client around a given {@link ChatClient}, e.g. in tests.
     *
     * @param client the client to ask; {@code null} switches LLM features off
     */
    SpringAiLlmClient(@Nullable ChatClient client) {
        this.chatClient = client;
    }

    private static @Nullable ChatClient chatClientOrNull(ChatClient.@Nullable Builder builder, String apiKey) {
        if (builder == null) {
            LOG.info("LLM features are off: spring.ai.model.chat is none");
            return null;
        }
        if (apiKey.isBlank() || "none".equals(apiKey)) {
            LOG.info("LLM features are off: GEMINI_API_KEY is not set");
            return null;
        }
        LOG.info("LLM features use Spring AI");
        return builder.build();
    }

    @Override
    public boolean isAvailable() {
        return chatClient != null;
    }

    @Override
    public <T> T generateJson(String instructions, String input, Class<T> type) {
        if (chatClient == null) {
            throw new LlmException("LLM features are off");
        }
        T answer;
        try {
            answer = chatClient.prompt()
                    .system(instructions)
                    .user(input)
                    .call()
                    .entity(type);
        } catch (RuntimeException e) {
            throw new LlmException("LLM request failed with message: " + e.getMessage(), e);
        }
        if (answer == null) {
            throw new LlmException("LLM answered with null.");
        }
        return answer;
    }
}

package com.leanLearn.backend.services.llm;

import org.springframework.ai.chat.client.ChatClient;

public class SpringAiLlmClient implements LlmClient {

    private final ChatClient chatClient;

    public SpringAiLlmClient(ChatClient chatClient) {
        this.chatClient = chatClient;
    }

    @Override
    public <T> T generateJson(String instructions, String input, Class<T> type) {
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

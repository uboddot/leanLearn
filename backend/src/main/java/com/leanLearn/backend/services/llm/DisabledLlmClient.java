package com.leanLearn.backend.services.llm;

/** Used when no LLM is configured, e.g. without an API key. LLM features are then off. */
public class DisabledLlmClient implements LlmClient {

    @Override
    public <T> T generateJson(String instructions, String input, Class<T> type) {
        throw new LlmException("No LLM configured");
    }

    @Override
    public boolean isAvailable() {
        return false;
    }
}

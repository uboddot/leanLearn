package com.leanLearn.backend.services.llm;

/** An LLM request failed: no model configured, the provider failed, or the answer had the wrong shape. */
public class LlmException extends RuntimeException {

    public LlmException(String message) {
        super(message);
    }

    public LlmException(String message, Throwable cause) {
        super(message, cause);
    }
}

package com.leanLearn.backend.services.llm;

/**
 * A large language model, independent of the provider behind it. Features (e.g. guessing a lemma, generating
 * sentences) build their own prompts on top of it. The implementation is {@link SpringAiLlmClient}; the provider
 * comes from the Spring AI starter and the {@code spring.ai.*} properties.
 */
public interface LlmClient {

    /**
     * Asks the model and maps its answer, which has to be JSON, to {@code type}.
     *
     * @param instructions what to do, including the shape of the JSON answer
     * @param input the data to work on, e.g. a word; kept apart from the instructions
     * @param type the record the JSON answer is mapped to
     * @param <T> type of the answer
     * @return the answer, never {@code null}
     * @throws LlmException if the model is unavailable, fails or answers with something that does not map to
     *         {@code type}
     */
    <T> T generateJson(String instructions, String input, Class<T> type);

    /**
     * Whether a model is configured. If not, {@link #generateJson} always fails and callers can skip it.
     *
     * @return {@code true} unless LLM features are switched off
     */
    default boolean isAvailable() {
        return true;
    }
}

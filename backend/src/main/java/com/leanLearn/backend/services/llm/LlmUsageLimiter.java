package com.leanLearn.backend.services.llm;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Daily limit of LLM requests per user, shared by all LLM features, so a single account cannot run up the bill.
 * Days are UTC. Counts live in memory: they reset on restart and are kept per backend instance.
 */
@Service
public class LlmUsageLimiter {

    private final int dailyLimit;
    private final Supplier<LocalDate> today;
    private final Map<String, Usage> usageByUser = new ConcurrentHashMap<>();

    /**
     * Creates the limiter.
     *
     * @param dailyLimit LLM requests a user may make per day
     */
    @Autowired
    public LlmUsageLimiter(@Value("${app.llm.daily-limit-per-user}") int dailyLimit) {
        this(dailyLimit, () -> LocalDate.now(ZoneOffset.UTC));
    }

    LlmUsageLimiter(int dailyLimit, Supplier<LocalDate> today) {
        this.dailyLimit = dailyLimit;
        this.today = today;
    }

    /**
     * Counts one LLM request for the user if the user has requests left today.
     *
     * @param userId the user the request is made for
     * @return {@code true} if the request may be made; {@code false} if today's limit is used up
     */
    public boolean tryAcquire(String userId) {
        LocalDate day = today.get();
        Usage usage = usageByUser.compute(userId, (id, old) -> old == null || !old.day().equals(day)
                ? new Usage(day, 1)
                : new Usage(day, Math.min(old.count() + 1, dailyLimit + 1)));
        return usage.count() <= dailyLimit;
    }

    private record Usage(LocalDate day, int count) {
    }
}

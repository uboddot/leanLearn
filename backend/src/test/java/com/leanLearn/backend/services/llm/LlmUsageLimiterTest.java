package com.leanLearn.backend.services.llm;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

class LlmUsageLimiterTest {

    private final AtomicReference<LocalDate> today = new AtomicReference<>(LocalDate.of(2026, 12, 10));
    private final LlmUsageLimiter limiter = new LlmUsageLimiter(2, today::get);

    @Test
    void allowsRequestsUpToTheDailyLimit() {
        assertThat(limiter.tryAcquire("u1")).isTrue();
        assertThat(limiter.tryAcquire("u1")).isTrue();
        assertThat(limiter.tryAcquire("u1")).isFalse();
        assertThat(limiter.tryAcquire("u1")).isFalse();
    }

    @Test
    void countsEachUserSeparately() {
        limiter.tryAcquire("u1");
        limiter.tryAcquire("u1");

        assertThat(limiter.tryAcquire("u1")).isFalse();
        assertThat(limiter.tryAcquire("u2")).isTrue();
    }

    @Test
    void resetsTheNextDay() {
        limiter.tryAcquire("u1");
        limiter.tryAcquire("u1");
        limiter.tryAcquire("u1");

        today.set(today.get().plusDays(1));

        assertThat(limiter.tryAcquire("u1")).isTrue();
    }

    @Test
    void zeroLimitAllowsNothing() {
        assertThat(new LlmUsageLimiter(0, today::get).tryAcquire("u1")).isFalse();
    }
}

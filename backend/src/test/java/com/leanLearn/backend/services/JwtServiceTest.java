package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.util.Base64;

import org.junit.jupiter.api.Test;

class JwtServiceTest {

    static final String SECRET = "bGVhbmxlYXJuLXRlc3Qtb25seS1qd3Qtc2VjcmV0LW5vdC1mb3ItcHJvZHVjdGlvbg==";
    private static final String OTHER_SECRET = Base64.getEncoder()
            .encodeToString("another-secret-that-is-long-enough-for-hs256".getBytes());

    private final JwtService jwtService = new JwtService(SECRET, Duration.ofHours(1));

    @Test
    void parsesSubjectOfGeneratedToken() {
        assertThat(jwtService.parseSubject(jwtService.generate("user-1"))).contains("user-1");
    }

    @Test
    void rejectsTamperedToken() {
        String token = jwtService.generate("user-1");
        String tampered = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");
        assertThat(jwtService.parseSubject(tampered)).isEmpty();
    }

    @Test
    void rejectsTokenSignedWithOtherKey() {
        String foreign = new JwtService(OTHER_SECRET, Duration.ofHours(1)).generate("user-1");
        assertThat(jwtService.parseSubject(foreign)).isEmpty();
    }

    @Test
    void rejectsExpiredToken() {
        String expired = new JwtService(SECRET, Duration.ofSeconds(-1)).generate("user-1");
        assertThat(jwtService.parseSubject(expired)).isEmpty();
    }

    @Test
    void rejectsGarbage() {
        assertThat(jwtService.parseSubject("not-a-jwt")).isEmpty();
    }

    @Test
    void failsWithoutSecret() {
        assertThatThrownBy(() -> new JwtService("", Duration.ofHours(1))).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void failsWithShortSecret() {
        String shortSecret = Base64.getEncoder().encodeToString("too-short".getBytes());
        assertThatThrownBy(() -> new JwtService(shortSecret, Duration.ofHours(1))).isInstanceOf(RuntimeException.class);
    }
}

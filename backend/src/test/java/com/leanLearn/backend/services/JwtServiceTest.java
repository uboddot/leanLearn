package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.util.Base64;

import org.junit.jupiter.api.Test;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

class JwtServiceTest {

    static final String SECRET = "bGVhbmxlYXJuLXRlc3Qtb25seS1qd3Qtc2VjcmV0LW5vdC1mb3ItcHJvZHVjdGlvbg==";
    private static final String OTHER_SECRET = Base64.getEncoder()
            .encodeToString("another-secret-that-is-long-enough-for-hs256".getBytes());

    private final JwtService jwtService = new JwtService(SECRET, Duration.ofHours(1));

    @Test
    void parsesSubjectOfGeneratedToken() {
        assertThat(jwtService.parse(jwtService.generate("user-1", false)))
                .contains(new JwtService.TokenUser("user-1", false));
    }

    @Test
    void tokenOfTheAdminSaysSo() {
        assertThat(jwtService.parse(jwtService.generate("user-1", true)))
                .contains(new JwtService.TokenUser("user-1", true));
    }

    @Test
    void tokenWithoutAdminClaimIsOfANormalUser() {
        String old = Jwts.builder().subject("user-1").signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(SECRET)))
                .compact();
        assertThat(jwtService.parse(old)).contains(new JwtService.TokenUser("user-1", false));
    }

    @Test
    void rejectsTamperedToken() {
        String token = jwtService.generate("user-1", false);
        String tampered = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");
        assertThat(jwtService.parse(tampered)).isEmpty();
    }

    @Test
    void rejectsTokenSignedWithOtherKey() {
        String foreign = new JwtService(OTHER_SECRET, Duration.ofHours(1)).generate("user-1", false);
        assertThat(jwtService.parse(foreign)).isEmpty();
    }

    @Test
    void rejectsExpiredToken() {
        String expired = new JwtService(SECRET, Duration.ofSeconds(-1)).generate("user-1", false);
        assertThat(jwtService.parse(expired)).isEmpty();
    }

    @Test
    void rejectsGarbage() {
        assertThat(jwtService.parse("not-a-jwt")).isEmpty();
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

package com.leanLearn.backend.services;

import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

/** Issues and verifies HS256 JWTs whose subject is the user id. */
@Service
public class JwtService {

    private final SecretKey key;
    private final Duration expiration;

    /**
     * @param secret base64 encoded key with at least 256 bits ({@code app.jwt.secret})
     * @param expiration token lifetime ({@code app.jwt.expiration})
     */
    public JwtService(@Value("${app.jwt.secret:}") String secret,
            @Value("${app.jwt.expiration:7d}") Duration expiration) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("app.jwt.secret (env APP_JWT_SECRET) must be set");
        }
        this.key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
        this.expiration = expiration;
    }

    public Duration getExpiration() {
        return expiration;
    }

    /** Creates a signed token for the given user id. */
    public String generate(String userId) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expiration)))
                .signWith(key)
                .compact();
    }

    /** Returns the user id if the token is valid, signed with our key and not expired. */
    public Optional<String> parseSubject(String token) {
        try {
            return Optional.ofNullable(
                    Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().getSubject());
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}

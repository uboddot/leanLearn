package com.leanLearn.backend.services;

import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

/** Issues and verifies HS256 JWTs whose subject is the user id. Tokens of the admin also say so. */
@Service
public class JwtService {

    private static final String ADMIN_CLAIM = "admin";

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

    /** Creates a signed token for the given user. */
    public String generate(String userId, boolean admin) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId)
                .claim(ADMIN_CLAIM, admin)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expiration)))
                .signWith(key)
                .compact();
    }

    /** Returns whom the token is for if it is valid, signed with our key and not expired. */
    public Optional<TokenUser> parse(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            // tokens from before there was an admin have no such claim
            boolean admin = Boolean.TRUE.equals(claims.get(ADMIN_CLAIM));
            return Optional.ofNullable(claims.getSubject()).map(userId -> new TokenUser(userId, admin));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    /** The user a token was issued to. */
    public record TokenUser(String userId, boolean admin) {
    }
}

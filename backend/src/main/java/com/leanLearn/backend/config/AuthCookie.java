package com.leanLearn.backend.config;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import com.leanLearn.backend.services.JwtService;

/** Builds the HttpOnly cookie that carries the JWT. */
@Component
public class AuthCookie {

    /** Name of the cookie holding the JWT. */
    public static final String NAME = "leanlearn_token";

    private final boolean secure;
    private final Duration maxAge;

    public AuthCookie(@Value("${app.jwt.cookie-secure:true}") boolean secure, JwtService jwtService) {
        this.secure = secure;
        this.maxAge = jwtService.getExpiration();
    }

    /** Cookie that stores the given token. */
    public ResponseCookie of(String token) {
        return build(token, maxAge);
    }

    /** Cookie that makes the browser delete the token. */
    public ResponseCookie clear() {
        return build("", Duration.ZERO);
    }

    private ResponseCookie build(String value, Duration age) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Strict")
                .path("/api")
                .maxAge(age)
                .build();
    }
}

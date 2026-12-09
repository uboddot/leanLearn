package com.leanLearn.backend.config;

import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.annotations.enums.SecuritySchemeIn;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.security.SecurityScheme;

/** Documents the JWT cookie in Swagger. Log in via {@code /api/auth/login} and Swagger UI sends the cookie. */
@Configuration
@SecurityScheme(name = OpenApiConfig.COOKIE_AUTH, type = SecuritySchemeType.APIKEY, in = SecuritySchemeIn.COOKIE,
        paramName = AuthCookie.NAME)
public class OpenApiConfig {

    /** Name of the security scheme for endpoints that need a login. */
    public static final String COOKIE_AUTH = "cookieAuth";
}

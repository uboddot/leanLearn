package com.leanLearn.backend.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.leanLearn.backend.config.AuthCookie;
import com.leanLearn.backend.config.OpenApiConfig;
import com.leanLearn.backend.model.dto.AuthRequest;
import com.leanLearn.backend.model.dto.RegisterRequest;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.model.dto.UserUpdateRequest;
import com.leanLearn.backend.services.AuthService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth", description = "Register, login, logout and the current user. The JWT is set as HttpOnly "
        + "cookie " + AuthCookie.NAME + ".")
public class AuthController {

    private final AuthService authService;
    private final AuthCookie authCookie;

    public AuthController(AuthService authService, AuthCookie authCookie) {
        this.authService = authService;
        this.authCookie = authCookie;
    }

    @PostMapping("/register")
    @Operation(summary = "Register", description = "Creates a user and logs it in by setting the auth cookie. "
            + "Needs the shared registration code of this server.")
    @ApiResponse(responseCode = "201", description = "User created, auth cookie set",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = UserDTO.class)))
    @ApiResponse(responseCode = "400", description = "Invalid username or password format, or no registration code",
            content = @Content)
    @ApiResponse(responseCode = "403", description = "Wrong registration code", content = @Content)
    @ApiResponse(responseCode = "409", description = "Username is already taken", content = @Content)
    public ResponseEntity<UserDTO> register(@Valid @RequestBody RegisterRequest request) {
        UserDTO user = authService.register(request);
        return withCookie(ResponseEntity.status(HttpStatus.CREATED), user);
    }

    @PostMapping("/login")
    @Operation(summary = "Login", description = "Checks the credentials and sets the auth cookie")
    @ApiResponse(responseCode = "200", description = "Logged in, auth cookie set",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = UserDTO.class)))
    @ApiResponse(responseCode = "400", description = "Invalid username or password format", content = @Content)
    @ApiResponse(responseCode = "401", description = "Wrong username or password", content = @Content)
    public ResponseEntity<UserDTO> login(@Valid @RequestBody AuthRequest request) {
        UserDTO user = authService.login(request);
        return withCookie(ResponseEntity.ok(), user);
    }

    @PostMapping("/logout")
    @Operation(summary = "Logout", description = "Deletes the auth cookie")
    @ApiResponse(responseCode = "204", description = "Auth cookie cleared")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, authCookie.clear().toString()).build();
    }

    @GetMapping("/me")
    @Operation(summary = "Current user", description = "Returns the logged in user")
    @SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
    @ApiResponse(responseCode = "200", description = "The logged in user",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = UserDTO.class)))
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public UserDTO me(@Parameter(hidden = true) @AuthenticationPrincipal String userId) {
        return authService.me(userId);
    }

    @PatchMapping("/me")
    @Operation(summary = "Update the current user", description = "Turns the AI features or the focus mode of the "
            + "logged in user on or off; settings left out stay as they are. Applies to the next request, without a "
            + "new login.")
    @SecurityRequirement(name = OpenApiConfig.COOKIE_AUTH)
    @ApiResponse(responseCode = "200", description = "The updated user",
            content = @Content(mediaType = "application/json", schema = @Schema(implementation = UserDTO.class)))
    @ApiResponse(responseCode = "400", description = "A setting is not a boolean", content = @Content)
    @ApiResponse(responseCode = "401", description = "Not logged in", content = @Content)
    public UserDTO updateMe(@Parameter(hidden = true) @AuthenticationPrincipal String userId,
            @Valid @RequestBody UserUpdateRequest request) {
        return authService.updateMe(userId, request);
    }

    private ResponseEntity<UserDTO> withCookie(ResponseEntity.BodyBuilder response, UserDTO user) {
        return response.header(HttpHeaders.SET_COOKIE, authCookie.of(authService.tokenFor(user)).toString()).body(user);
    }
}

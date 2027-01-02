package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Optional;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.model.dto.AuthRequest;
import com.leanLearn.backend.model.dto.RegisterRequest;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.model.dto.UserUpdateRequest;
import com.leanLearn.backend.repository.AppUserRepository;

class AuthServiceTest {

    private static final String CODE = "test-code-ä";

    private final AppUserRepository repository = mock(AppUserRepository.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final JwtService jwtService = new JwtService(JwtServiceTest.SECRET, Duration.ofHours(1));
    private final AuthService authService = new AuthService(repository, encoder, jwtService, CODE);

    private final AuthRequest request = new AuthRequest("anna", "secret123");
    private final RegisterRequest registerRequest = new RegisterRequest("anna", "secret123", CODE);

    @Test
    void registerStoresHashedPassword() {
        when(repository.existsByUsername("anna")).thenReturn(false);
        when(repository.save(any(AppUser.class))).thenAnswer(inv -> inv.getArgument(0));

        UserDTO user = authService.register(registerRequest);

        assertThat(user.username()).isEqualTo("anna");
        assertThat(user.usesAiFeatures()).isFalse();
        verify(repository).save(argThat(u ->
                !u.getPasswordHash().equals("secret123") && encoder.matches("secret123", u.getPasswordHash())));
    }

    @Test
    void registerRejectsTakenUsername() {
        when(repository.existsByUsername("anna")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(registerRequest))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(repository, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", " ", "wrong", "test-code", "TEST-CODE-Ä", "test-code-ä "})
    void registerRejectsWrongCodeBeforeLookingUpTheUsername(String code) {
        assertThatThrownBy(() -> authService.register(new RegisterRequest("anna", "secret123", code)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(e.getReason()).isEqualTo("Wrong registration code");
                });
        verifyNoInteractions(repository);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", " "})
    void failsWithoutRegistrationCode(String code) {
        assertThatThrownBy(() -> new AuthService(repository, encoder, jwtService, code))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("APP_REGISTRATION_CODE");
    }

    @Test
    void registerRequestDoesNotPrintSecrets() {
        assertThat(registerRequest.toString()).contains("anna").doesNotContain("secret123", CODE);
    }

    @Test
    void loginWithCorrectPassword() {
        when(repository.findByUsername("anna")).thenReturn(Optional.of(new AppUser("anna", encoder.encode("secret123"))));

        assertThat(authService.login(request).username()).isEqualTo("anna");
    }

    @Test
    void loginWithWrongPasswordIsUnauthorized() {
        when(repository.findByUsername("anna")).thenReturn(Optional.of(new AppUser("anna", encoder.encode("other-pw"))));

        assertUnauthorized(() -> authService.login(request));
    }

    @Test
    void loginWithUnknownUserIsUnauthorized() {
        when(repository.findByUsername("anna")).thenReturn(Optional.empty());

        assertUnauthorized(() -> authService.login(request));
    }

    @Test
    void meOfDeletedUserIsUnauthorized() {
        when(repository.findById("gone")).thenReturn(Optional.empty());

        assertUnauthorized(() -> authService.me("gone"));
    }

    @Test
    void updateMeTurnsAiFeaturesOnAndOff() {
        AppUser anna = new AppUser("anna", "hash");
        when(repository.findById("u1")).thenReturn(Optional.of(anna));

        assertThat(authService.updateMe("u1", new UserUpdateRequest(true, null)).usesAiFeatures()).isTrue();
        assertThat(anna.usesAiFeatures()).isTrue();
        assertThat(authService.updateMe("u1", new UserUpdateRequest(false, null)).usesAiFeatures()).isFalse();
        assertThat(anna.usesAiFeatures()).isFalse();
    }

    @Test
    void updateMeChangesOnlyTheGivenSettings() {
        AppUser anna = new AppUser("anna", "hash");
        when(repository.findById("u1")).thenReturn(Optional.of(anna));

        assertThat(anna.isFocusMode()).as("on for new users").isTrue();
        assertThat(authService.updateMe("u1", new UserUpdateRequest(null, false)).focusMode()).isFalse();
        assertThat(anna.usesAiFeatures()).isFalse();
        authService.updateMe("u1", new UserUpdateRequest(true, null));
        assertThat(anna.isFocusMode()).as("stays off").isFalse();
        assertThat(anna.usesAiFeatures()).isTrue();
    }

    @Test
    void updateMeOfDeletedUserIsUnauthorized() {
        when(repository.findById("gone")).thenReturn(Optional.empty());

        assertUnauthorized(() -> authService.updateMe("gone", new UserUpdateRequest(true, null)));
    }

    private static void assertUnauthorized(ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}

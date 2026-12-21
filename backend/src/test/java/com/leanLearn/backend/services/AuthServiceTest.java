package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Optional;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.model.dto.AuthRequest;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.repository.AppUserRepository;

class AuthServiceTest {

    private final AppUserRepository repository = mock(AppUserRepository.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final AuthService authService =
            new AuthService(repository, encoder, new JwtService(JwtServiceTest.SECRET, Duration.ofHours(1)));

    private final AuthRequest request = new AuthRequest("anna", "secret123");

    @Test
    void registerStoresHashedPassword() {
        when(repository.existsByUsername("anna")).thenReturn(false);
        when(repository.save(any(AppUser.class))).thenAnswer(inv -> inv.getArgument(0));

        UserDTO user = authService.register(request);

        assertThat(user.username()).isEqualTo("anna");
        assertThat(user.usesAiFeatures()).isFalse();
        verify(repository).save(argThat(u ->
                !u.getPasswordHash().equals("secret123") && encoder.matches("secret123", u.getPasswordHash())));
    }

    @Test
    void registerRejectsTakenUsername() {
        when(repository.existsByUsername("anna")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(repository, never()).save(any());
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

    private static void assertUnauthorized(ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}

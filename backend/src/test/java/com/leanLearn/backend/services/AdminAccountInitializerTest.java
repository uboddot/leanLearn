package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.repository.AppUserRepository;

class AdminAccountInitializerTest {

    private final AppUserRepository repository = mock(AppUserRepository.class);
    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);

    private void start(String username, String password) {
        new AdminAccountInitializer(repository, encoder, username, password).run(new DefaultApplicationArguments());
    }

    @Test
    void createsTheAdminAndDeletesThoseWithAnotherName() {
        when(repository.findByUsername("boss")).thenReturn(Optional.empty());

        start("boss", "secret123");

        verify(repository).deleteByAdminTrueAndUsernameNot("boss");
        verify(repository).save(argThat(u -> u.isAdmin() && u.getUsername().equals("boss")
                && encoder.matches("secret123", u.getPasswordHash())));
    }

    @Test
    void updatesAChangedPassword() {
        AppUser admin = AppUser.admin("boss", encoder.encode("old-password"));
        when(repository.findByUsername("boss")).thenReturn(Optional.of(admin));

        start("boss", "secret123");

        assertThat(encoder.matches("secret123", admin.getPasswordHash())).isTrue();
    }

    @Test
    void keepsTheHashOfAnUnchangedPassword() {
        String hash = encoder.encode("secret123");
        AppUser admin = AppUser.admin("boss", hash);
        when(repository.findByUsername("boss")).thenReturn(Optional.of(admin));

        start("boss", "secret123");

        assertThat(admin.getPasswordHash()).isEqualTo(hash);
    }

    @Test
    void neverPromotesANormalUser() {
        AppUser anna = new AppUser("anna", encoder.encode("secret123"));
        when(repository.findByUsername("anna")).thenReturn(Optional.of(anna));

        assertThatThrownBy(() -> start("anna", "secret123")).isInstanceOf(IllegalStateException.class);
        assertThat(anna.isAdmin()).isFalse();
    }

    @Test
    void withoutConfigurationThereIsNoAdmin() {
        start("", "");

        verify(repository).deleteByAdminTrueAndUsernameNot("");
        verify(repository, never()).save(any());
    }

    @ParameterizedTest
    @CsvSource({"boss,''", "'',secret123", "ab,secret123", "boss,short"})
    void failsWithHalfOrUnusableConfiguration(String username, String password) {
        assertThatThrownBy(() -> new AdminAccountInitializer(repository, encoder, username, password))
                .isInstanceOf(IllegalStateException.class);
    }
}

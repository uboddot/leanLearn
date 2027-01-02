package com.leanLearn.backend.services;

import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.repository.AppUserRepository;

/**
 * Makes the admin account match {@code app.admin.username} and {@code app.admin.password} on every start: creates it,
 * updates its password, and deletes admin accounts with another name, so an old login stops working. Without the two
 * properties there is no admin.
 */
@Service
public class AdminAccountInitializer implements ApplicationRunner {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String username;
    private final String password;

    public AdminAccountInitializer(AppUserRepository userRepository, PasswordEncoder passwordEncoder,
            @Value("${app.admin.username:}") String username, @Value("${app.admin.password:}") String password) {
        if (username.isBlank() != password.isBlank()) {
            throw new IllegalStateException("Set both app.admin.username and app.admin.password "
                    + "(env APP_ADMIN_USERNAME, APP_ADMIN_PASSWORD), or neither");
        }
        // the limits of AuthRequest: with other values nobody could log in
        if (!username.isBlank() && (username.length() < 3 || username.length() > 50
                || password.length() < 8 || password.length() > 72)) {
            throw new IllegalStateException("app.admin.username needs 3 to 50 characters, app.admin.password 8 to 72");
        }
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.username = username;
        this.password = password;
    }

    /** Fails if the name belongs to a normal user, who must not become admin unnoticed. */
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        userRepository.deleteByAdminTrueAndUsernameNot(username);
        if (username.isBlank()) {
            return;
        }
        Optional<AppUser> existing = userRepository.findByUsername(username);
        if (existing.isEmpty()) {
            userRepository.save(AppUser.admin(username, passwordEncoder.encode(password)));
            return;
        }
        AppUser user = existing.get();
        if (!user.isAdmin()) {
            throw new IllegalStateException("app.admin.username is the name of a normal user; choose another one");
        }
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            user.setPasswordHash(passwordEncoder.encode(password));
        }
    }
}

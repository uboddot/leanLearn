package com.leanLearn.backend.services;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.model.dto.AuthRequest;
import com.leanLearn.backend.model.dto.RegisterRequest;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.model.dto.UserUpdateRequest;
import com.leanLearn.backend.repository.AppUserRepository;

@Service
public class AuthService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final byte[] registrationCode;

    /**
     * @param registrationCode shared code needed to register ({@code app.registration.code})
     */
    public AuthService(AppUserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
            @Value("${app.registration.code:}") String registrationCode) {
        if (registrationCode.isBlank()) {
            throw new IllegalStateException("app.registration.code (env APP_REGISTRATION_CODE) must be set");
        }
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.registrationCode = registrationCode.getBytes(StandardCharsets.UTF_8);
    }

    /**
     * Creates a new user. Fails with 403 if the registration code is wrong, checked first so that nobody without the
     * code learns which usernames exist, and with 409 if the username is taken.
     */
    public UserDTO register(RegisterRequest request) {
        // constant time, so the response time does not reveal how much of the code is right
        if (!MessageDigest.isEqual(registrationCode, request.registrationCode().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Wrong registration code");
        }
        if (userRepository.existsByUsername(request.username())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username is already taken");
        }
        AppUser user = new AppUser(request.username(), passwordEncoder.encode(request.password()));
        return UserDTO.from(userRepository.save(user));
    }

    /** Checks the credentials. Fails with 401 without revealing whether the user exists. */
    public UserDTO login(AuthRequest request) {
        return userRepository.findByUsername(request.username())
                .filter(user -> passwordEncoder.matches(request.password(), user.getPasswordHash()))
                .map(UserDTO::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password"));
    }

    /** Returns the user with the given id, or 401 if it no longer exists. */
    public UserDTO me(String userId) {
        return userRepository.findById(userId)
                .map(UserDTO::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    /**
     * Changes the given settings of the user with the given id; null ones stay as they are. Fails with 401 if the
     * user no longer exists.
     */
    @Transactional
    public UserDTO updateMe(String userId, UserUpdateRequest request) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Boolean usesAiFeatures = request.usesAiFeatures();
        if (usesAiFeatures != null) {
            user.setUsesAiFeatures(usesAiFeatures);
        }
        Boolean focusMode = request.focusMode();
        if (focusMode != null) {
            user.setFocusMode(focusMode);
        }
        return UserDTO.from(user);
    }

    public String tokenFor(UserDTO user) {
        return jwtService.generate(user.id(), user.admin());
    }
}

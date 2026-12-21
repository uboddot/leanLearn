package com.leanLearn.backend.services;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.model.dto.AuthRequest;
import com.leanLearn.backend.model.dto.UserDTO;
import com.leanLearn.backend.repository.AppUserRepository;

@Service
public class AuthService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(AppUserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    /** Creates a new user. Fails with 409 if the username is taken. */
    public UserDTO register(AuthRequest request) {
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

    public String tokenFor(UserDTO user) {
        return jwtService.generate(user.id());
    }
}

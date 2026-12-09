package com.leanLearn.backend.model;

public record UserDTO(String id, String username) {

    public static UserDTO from(AppUser user) {
        return new UserDTO(user.getId(), user.getUsername());
    }
}

package com.leanLearn.backend.model.entity;

import java.time.Instant;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String username;
    private String passwordHash;
    private Instant createdAt;
    /** Whether the user may use features backed by an LLM; off for new users. */
    private boolean usesAiFeatures;
    /** Whether practicing on a phone uses focus mode, answering cards by swiping; on for new users. */
    private boolean focusMode = true;
    /** Whether this is the admin account, see {@code AdminAccountInitializer}. */
    private boolean admin;

    protected AppUser() {
    }

    public AppUser(String username, String passwordHash) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.createdAt = Instant.now();
    }

    /** Creates an admin account. */
    public static AppUser admin(String username, String passwordHash) {
        AppUser user = new AppUser(username, passwordHash);
        user.admin = true;
        return user;
    }

    public String getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public boolean usesAiFeatures() {
        return usesAiFeatures;
    }

    public void setUsesAiFeatures(boolean usesAiFeatures) {
        this.usesAiFeatures = usesAiFeatures;
    }

    public boolean isFocusMode() {
        return focusMode;
    }

    public void setFocusMode(boolean focusMode) {
        this.focusMode = focusMode;
    }

    public boolean isAdmin() {
        return admin;
    }
}

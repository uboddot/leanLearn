package com.leanLearn.backend.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.leanLearn.backend.model.entity.AppUser;

import jakarta.persistence.LockModeType;

public interface AppUserRepository extends JpaRepository<AppUser, String> {

    Optional<AppUser> findByUsername(String username);

    boolean existsByUsername(String username);

    /** Deletes the admin accounts with another name; normal users stay. */
    void deleteByAdminTrueAndUsernameNot(String username);

    /** Locks the user until the transaction ends, so two imports of list words for one user cannot interleave. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AppUser> findLockedById(String id);
}

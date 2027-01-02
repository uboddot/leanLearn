package com.leanLearn.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.leanLearn.backend.model.entity.Feedback;

import jakarta.persistence.LockModeType;

public interface FeedbackRepository extends JpaRepository<Feedback, String> {

    /** Loads the votes in the same query, not one query per feedback. */
    @EntityGraph(attributePaths = "voterIds")
    List<Feedback> findAllByOrderByCreatedAtDesc();

    /** Locks the feedback until the transaction ends, so a double click cannot create two issues for it. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Feedback> findLockedById(String id);
}

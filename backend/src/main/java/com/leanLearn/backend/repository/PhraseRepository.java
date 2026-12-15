package com.leanLearn.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.leanLearn.backend.model.Phrase;

public interface PhraseRepository extends JpaRepository<Phrase, String> {

    /** Newest first. Loads the lines in the same query, not one query per phrase. */
    @EntityGraph(attributePaths = "lines")
    List<Phrase> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<Phrase> findByIdAndUserId(String id, String userId);
}

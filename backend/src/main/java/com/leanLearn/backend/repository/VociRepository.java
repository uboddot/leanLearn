package com.leanLearn.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.leanLearn.backend.model.Voci;

public interface VociRepository extends JpaRepository<Voci, String> {

    /** Loads the examples in the same query, not one query per word. */
    @EntityGraph(attributePaths = "examples")
    List<Voci> findByUserIdOrderByOriginalAsc(String userId);

    Optional<Voci> findByIdAndUserId(String id, String userId);

    List<Voci> findByUserIdAndLevelIn(String userId, Collection<Integer> levels);
}

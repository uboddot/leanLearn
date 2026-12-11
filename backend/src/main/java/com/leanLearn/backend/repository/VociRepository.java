package com.leanLearn.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.leanLearn.backend.model.Voci;

public interface VociRepository extends JpaRepository<Voci, String> {

    /** Loads the translations and examples in the same query, not two queries per word. */
    @EntityGraph(attributePaths = {"translations", "examples"})
    List<Voci> findByUserIdOrderByOriginalAsc(String userId);

    Optional<Voci> findByIdAndUserId(String id, String userId);

    /** Loads the translations too: the caller reads them outside a transaction. */
    @EntityGraph(attributePaths = "translations")
    List<Voci> findByUserIdAndLevelIn(String userId, Collection<Integer> levels);
}

package com.leanLearn.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.leanLearn.backend.model.Voci;

public interface VociRepository extends JpaRepository<Voci, String> {

    /** Loads the translations and examples in the same query, not two queries per word. */
    @EntityGraph(attributePaths = {"translations", "examples"})
    List<Voci> findByUserIdOrderByOriginalAsc(String userId);

    Optional<Voci> findByIdAndUserId(String id, String userId);

    /** The senses of a word, with their translations: the caller reads them outside a transaction. */
    @EntityGraph(attributePaths = "translations")
    List<Voci> findByUserIdAndOriginal(String userId, String original);

    /** The sense position after the user's last word with this original; 0 if there is none. */
    @Query("select coalesce(max(v.sensePosition) + 1, 0) from Voci v "
            + "where v.userId = :userId and v.original = :original")
    int nextSensePosition(@Param("userId") String userId, @Param("original") String original);

    /** Loads the translations too: the caller reads them outside a transaction. */
    @EntityGraph(attributePaths = "translations")
    List<Voci> findByUserIdAndLevelIn(String userId, Collection<Integer> levels);
}

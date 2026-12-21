package com.leanLearn.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.leanLearn.backend.model.dto.TagCount;
import com.leanLearn.backend.model.entity.Voci;

import jakarta.persistence.LockModeType;

public interface VociRepository extends JpaRepository<Voci, String> {

    /**
     * Loads the translations and examples in the same query, not two queries per word. The tags come in batches,
     * see {@link Voci#getTags}.
     */
    @EntityGraph(attributePaths = {"translations", "examples"})
    List<Voci> findByUserIdOrderByOriginalAsc(String userId);

    /** Each tag of the user's words with how many words have it. */
    @Query("select new com.leanLearn.backend.model.dto.TagCount(t.name, count(v)) from Voci v join v.tags t "
            + "where v.userId = :userId group by t.name")
    List<TagCount> countTagsByUserId(@Param("userId") String userId);

    Optional<Voci> findByIdAndUserId(String id, String userId);

    /** Locks the word until the transaction ends, so two splits, merges or added examples cannot interleave. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Voci> findLockedByIdAndUserId(String id, String userId);

    /** Loads the translations too: the caller reads them outside a transaction. */
    @EntityGraph(attributePaths = "translations")
    Optional<Voci> findWithTranslationsByIdAndUserId(String id, String userId);

    /** The first three other senses of a word, with their translations, for a prompt that stays small. */
    @EntityGraph(attributePaths = "translations")
    List<Voci> findTop3ByUserIdAndOriginalAndIdNotOrderBySensePositionAsc(String userId, String original, String id);

    /** The sense position after the user's last word with this original; 0 if there is none. */
    @Query("select coalesce(max(v.sensePosition) + 1, 0) from Voci v "
            + "where v.userId = :userId and v.original = :original")
    int nextSensePosition(@Param("userId") String userId, @Param("original") String original);

    /** Loads the translations too: the caller reads them outside a transaction. */
    @EntityGraph(attributePaths = "translations")
    List<Voci> findByUserIdAndLevelIn(String userId, Collection<Integer> levels);
}

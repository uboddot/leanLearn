package com.leanLearn.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.leanLearn.backend.model.entity.Phrase;
import com.leanLearn.backend.model.dto.TagCount;

public interface PhraseRepository extends JpaRepository<Phrase, String> {

    /** Newest first. Loads the lines and tags in the same query, not two queries per phrase. */
    @EntityGraph(attributePaths = {"lines", "tags"})
    List<Phrase> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<Phrase> findByIdAndUserId(String id, String userId);

    /** Each tag of the user's phrases with how many phrases have it. */
    @Query("select new com.leanLearn.backend.model.dto.TagCount(t.name, count(p)) from Phrase p join p.tags t "
            + "where p.userId = :userId group by t.name")
    List<TagCount> countTagsByUserId(@Param("userId") String userId);
}

package com.leanLearn.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.leanLearn.backend.model.dto.CefrLevelDTO;
import com.leanLearn.backend.model.entity.CefrWord;

public interface CefrWordRepository extends JpaRepository<CefrWord, String> {

    /** The levels that have words, with their word counts, A1 first. */
    @Query("select new com.leanLearn.backend.model.dto.CefrLevelDTO(w.level, count(w)) from CefrWord w "
            + "group by w.level order by w.level")
    List<CefrLevelDTO> countByLevel();

    /** A level's list in its order. Loads the translations in the same query, not one query per word. */
    @EntityGraph(attributePaths = "translations")
    List<CefrWord> findByLevelOrderByPosition(String level);
}

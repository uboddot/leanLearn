package com.leanLearn.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.leanLearn.backend.model.entity.LevelChange;

public interface LevelChangeRepository extends JpaRepository<LevelChange, String> {

    /** The level changes of the user's words, oldest first; those of phrases are left out. */
    @Query("select c from LevelChange c, Voci v where v.id = c.vociId and v.userId = :userId "
            + "order by c.changedAt")
    List<LevelChange> findVociChangesByUserId(String userId);
}

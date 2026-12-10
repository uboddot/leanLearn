package com.leanLearn.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.leanLearn.backend.model.VociLevelChange;

public interface VociLevelChangeRepository extends JpaRepository<VociLevelChange, String> {

    /** The level changes of the user's words, oldest first. */
    @Query("select c from VociLevelChange c, Voci v where v.id = c.vociId and v.userId = :userId "
            + "order by c.changedAt")
    List<VociLevelChange> findByUserId(String userId);
}

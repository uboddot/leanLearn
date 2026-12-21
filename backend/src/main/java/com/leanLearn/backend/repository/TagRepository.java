package com.leanLearn.backend.repository;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.leanLearn.backend.model.entity.Tag;

public interface TagRepository extends JpaRepository<Tag, String> {

    /** The user's tags with these names; names the user has no tag for are left out. */
    List<Tag> findByUserIdAndNameIn(String userId, Collection<String> names);

    /**
     * Deletes the user's tags that no word and no phrase has any more. Flushes first, so changes to the tags of
     * words and phrases in this transaction count.
     *
     * @return how many were deleted
     */
    @Modifying(flushAutomatically = true)
    @Query("delete from Tag t where t.userId = :userId "
            + "and not exists (select v from Voci v join v.tags vt where vt = t) "
            + "and not exists (select p from Phrase p join p.tags pt where pt = t)")
    int deleteUnusedByUserId(@Param("userId") String userId);
}

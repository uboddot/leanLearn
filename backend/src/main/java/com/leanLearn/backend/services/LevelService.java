package com.leanLearn.backend.services;

import java.time.Instant;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.leanLearn.backend.model.entity.Practicable;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.repository.LevelChangeRepository;

/** The level of words and phrases and its history, the same for both. Saving the word or phrase is the caller's. */
@Service
@Transactional
public class LevelService {

    private final LevelChangeRepository levelChangeRepository;

    public LevelService(LevelChangeRepository levelChangeRepository) {
        this.levelChangeRepository = levelChangeRepository;
    }

    /** Records the level of something just saved as its first level change. */
    public void recordFirst(Practicable item, Instant at) {
        levelChangeRepository.save(item.levelChange(at));
    }

    /**
     * Applies a practice answer, see {@link PracticeResult#nextLevel}: {@code KNOWN} and {@code RESET} set the level
     * and stamp the time it was set, {@code STAY} changes nothing. Only a level that really changes is recorded in
     * the level history, so {@code KNOWN} at the top level records nothing.
     *
     * @return whether the item changed and has to be saved
     */
    public boolean practice(Practicable item, PracticeResult result) {
        if (result == PracticeResult.STAY) {
            return false;
        }
        Instant now = Instant.now();
        int level = result.nextLevel(item.getLevel());
        boolean changed = level != item.getLevel();
        item.setLevel(level, now);
        if (changed) {
            levelChangeRepository.save(item.levelChange(now));
        }
        return true;
    }
}

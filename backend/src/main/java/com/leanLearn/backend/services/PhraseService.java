package com.leanLearn.backend.services;

import java.time.Instant;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.Phrase;
import com.leanLearn.backend.model.dto.PhraseDTO;
import com.leanLearn.backend.model.dto.PhraseRequest;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.repository.PhraseRepository;

/**
 * The phrases and scenes of a user. A phrase of another user is treated as if it did not exist. Transactional, so
 * the lazily loaded lines can be read while building the DTOs.
 */
@Service
@Transactional
public class PhraseService {

    private final PhraseRepository phraseRepository;
    private final LevelService levelService;
    private final TagService tagService;

    public PhraseService(PhraseRepository phraseRepository, LevelService levelService, TagService tagService) {
        this.phraseRepository = phraseRepository;
        this.levelService = levelService;
        this.tagService = tagService;
    }

    /** The user's phrases, newest first. */
    public List<PhraseDTO> getAll(String userId) {
        return phraseRepository.findByUserIdOrderByCreatedAtDesc(userId).stream().map(PhraseDTO::from).toList();
    }

    /** The request's values are already stripped, see {@link PhraseRequest}. Records level 1 as its first level. */
    public PhraseDTO create(String userId, PhraseRequest request) {
        Instant now = Instant.now();
        Phrase phrase = new Phrase(userId, request.title(), request.toLines(), now);
        phrase.setTags(tagService.resolve(userId, request.tags()));
        phrase = phraseRepository.save(phrase);
        levelService.recordFirst(phrase, now);
        return PhraseDTO.from(phrase);
    }

    /**
     * Replaces the title, lines (in the request's order) and tags of a phrase. Its level is kept: fixing a typo is not
     * forgetting the phrase.
     */
    public PhraseDTO update(String userId, String id, PhraseRequest request) {
        Phrase phrase = find(userId, id);
        phrase.setContent(request.title(), request.toLines());
        phrase.setTags(tagService.resolve(userId, request.tags()));
        phrase = phraseRepository.save(phrase);
        tagService.deleteUnused(userId); // a tag it no longer has may have been its last
        return PhraseDTO.from(phrase);
    }

    /** Deletes the phrase with its level history, and tags no other word or phrase has. */
    public void delete(String userId, String id) {
        phraseRepository.delete(find(userId, id));
        tagService.deleteUnused(userId);
    }

    /** Applies a practice answer to the phrase as a whole, see {@link LevelService#practice}. */
    public PhraseDTO practice(String userId, String id, PracticeResult result) {
        Phrase phrase = find(userId, id);
        return PhraseDTO.from(levelService.practice(phrase, result) ? phraseRepository.save(phrase) : phrase);
    }

    private Phrase find(String userId, String id) {
        return phraseRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Phrase not found: " + id));
    }
}

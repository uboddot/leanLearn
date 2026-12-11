package com.leanLearn.backend.services;

import java.time.Instant;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.Grammar;
import com.leanLearn.backend.model.LevelChangeDTO;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.model.VociLevelChange;
import com.leanLearn.backend.model.VociRequest;
import com.leanLearn.backend.repository.VociLevelChangeRepository;
import com.leanLearn.backend.repository.VociRepository;

/**
 * The words of a user. A word of another user is treated as if it did not exist. Transactional, so the
 * lazily loaded translations and example sentences can be read while building the DTOs.
 */
@Service
@Transactional
public class VociService {

    private final VociRepository vociRepository;
    private final VociLevelChangeRepository levelChangeRepository;

    public VociService(VociRepository vociRepository, VociLevelChangeRepository levelChangeRepository) {
        this.vociRepository = vociRepository;
        this.levelChangeRepository = levelChangeRepository;
    }

    public List<VociDTO> getAll(String userId) {
        return vociRepository.findByUserIdOrderByOriginalAsc(userId).stream().map(VociDTO::from).toList();
    }

    /** Every level the user's words got, oldest first. Deleted words take their history with them. */
    public List<LevelChangeDTO> getLevelChanges(String userId) {
        return levelChangeRepository.findByUserId(userId).stream().map(LevelChangeDTO::from).toList();
    }

    /** The request's values are already stripped, see {@link VociRequest}. Records level 1 as its first level. */
    public VociDTO create(String userId, VociRequest request) {
        Instant now = Instant.now();
        Voci voci = new Voci(userId, request.original(), request.pos(),
                request.toTranslations(), request.examples(), now);
        voci.setDictionaryInfo(request.ipa(), Grammar.from(request.grammar()));
        voci = vociRepository.save(voci);
        levelChangeRepository.save(new VociLevelChange(voci.getId(), voci.getLevel(), now));
        return VociDTO.from(voci);
    }

    /**
     * Changes the text, part of speech, pronunciation, grammar, translations and example sentences of a word. The
     * translations are stored in the request's order, so reordering them is an update too. Its level is kept: fixing
     * a typo is not forgetting the word.
     */
    public VociDTO update(String userId, String id, VociRequest request) {
        Voci voci = find(userId, id);
        voci.setText(request.original(), request.pos(), request.toTranslations(), request.examples());
        voci.setDictionaryInfo(request.ipa(), Grammar.from(request.grammar()));
        return VociDTO.from(vociRepository.save(voci));
    }

    public void delete(String userId, String id) {
        vociRepository.delete(find(userId, id));
    }

    /**
     * Applies a practice answer: {@code KNOWN} moves the word up one level, {@code RESET} puts it back to the
     * first level and both stamp the time the level was set. {@code STAY} changes nothing. Only a level that
     * really changes is recorded in the level history, so {@code KNOWN} at the top level records nothing.
     */
    public VociDTO practice(String userId, String id, PracticeResult result) {
        Voci voci = find(userId, id);
        int level = switch (result) {
            case KNOWN -> Math.min(voci.getLevel() + 1, Voci.MAX_LEVEL);
            case RESET -> Voci.MIN_LEVEL;
            case STAY -> voci.getLevel();
        };
        if (result == PracticeResult.STAY) {
            return VociDTO.from(voci);
        }
        Instant now = Instant.now();
        if (level != voci.getLevel()) {
            levelChangeRepository.save(new VociLevelChange(voci.getId(), level, now));
        }
        voci.setLevel(level, now);
        return VociDTO.from(vociRepository.save(voci));
    }

    private Voci find(String userId, String id) {
        return vociRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + id));
    }
}

package com.leanLearn.backend.services;

import java.time.Instant;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.model.VociRequest;
import com.leanLearn.backend.repository.VociRepository;

/**
 * The words of a user. A word of another user is treated as if it did not exist. Transactional, so the
 * lazily loaded example sentences can be read while building the DTOs.
 */
@Service
@Transactional
public class VociService {

    private final VociRepository vociRepository;

    public VociService(VociRepository vociRepository) {
        this.vociRepository = vociRepository;
    }

    public List<VociDTO> getAll(String userId) {
        return vociRepository.findByUserIdOrderByOriginalAsc(userId).stream().map(VociDTO::from).toList();
    }

    public VociDTO create(String userId, VociRequest request) {
        Voci voci = new Voci(userId, request.original().strip(), request.translation().strip(),
                stripped(request.examples()), Instant.now());
        return VociDTO.from(vociRepository.save(voci));
    }

    /**
     * Changes the text and example sentences of a word. Its level is kept: fixing a typo is not forgetting
     * the word.
     */
    public VociDTO update(String userId, String id, VociRequest request) {
        Voci voci = find(userId, id);
        voci.setText(request.original().strip(), request.translation().strip(), stripped(request.examples()));
        return VociDTO.from(vociRepository.save(voci));
    }

    private static List<String> stripped(List<String> examples) {
        return examples.stream().map(String::strip).toList();
    }

    public void delete(String userId, String id) {
        vociRepository.delete(find(userId, id));
    }

    /**
     * Applies a practice answer: {@code KNOWN} moves the word up one level, {@code RESET} puts it back to the
     * first level and both stamp the time the level was set. {@code STAY} changes nothing.
     */
    public VociDTO practice(String userId, String id, PracticeResult result) {
        Voci voci = find(userId, id);
        switch (result) {
            case KNOWN -> voci.setLevel(Math.min(voci.getLevel() + 1, Voci.MAX_LEVEL), Instant.now());
            case RESET -> voci.setLevel(Voci.MIN_LEVEL, Instant.now());
            case STAY -> {
                return VociDTO.from(voci);
            }
        }
        return VociDTO.from(vociRepository.save(voci));
    }

    private Voci find(String userId, String id) {
        return vociRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + id));
    }
}

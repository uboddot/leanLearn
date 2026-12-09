package com.leanLearn.backend.services;

import java.time.Instant;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.CreateVociRequest;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.repository.VociRepository;

/** The words of a user. A word of another user is treated as if it did not exist. */
@Service
public class VociService {

    private final VociRepository vociRepository;

    public VociService(VociRepository vociRepository) {
        this.vociRepository = vociRepository;
    }

    public List<VociDTO> getAll(String userId) {
        return vociRepository.findByUserIdOrderByOriginalAsc(userId).stream().map(VociDTO::from).toList();
    }

    public VociDTO create(String userId, CreateVociRequest request) {
        Voci voci = new Voci(userId, request.original().strip(), request.translation().strip(), Instant.now());
        return VociDTO.from(vociRepository.save(voci));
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

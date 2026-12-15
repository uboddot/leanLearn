package com.leanLearn.backend.services;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.leanLearn.backend.model.TagCount;
import com.leanLearn.backend.model.TagDTO;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.VociRepository;

/** The tags a user has given their words and phrases. A tag exists while a word or phrase has it. */
@Service
@Transactional(readOnly = true)
public class TagService {

    private final VociRepository vociRepository;
    private final PhraseRepository phraseRepository;

    public TagService(VociRepository vociRepository, PhraseRepository phraseRepository) {
        this.vociRepository = vociRepository;
        this.phraseRepository = phraseRepository;
    }

    /** Every tag of the user's words and phrases with how many of each have it, sorted by name. */
    public List<TagDTO> getAll(String userId) {
        Map<String, long[]> counts = new TreeMap<>(); // tag -> {words, phrases}
        for (TagCount count : vociRepository.countTagsByUserId(userId)) {
            counts.computeIfAbsent(count.tag(), tag -> new long[2])[0] = count.count();
        }
        for (TagCount count : phraseRepository.countTagsByUserId(userId)) {
            counts.computeIfAbsent(count.tag(), tag -> new long[2])[1] = count.count();
        }
        return counts.entrySet().stream()
                .map(entry -> new TagDTO(entry.getKey(), entry.getValue()[0], entry.getValue()[1]))
                .toList();
    }
}

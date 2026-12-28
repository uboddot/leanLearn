package com.leanLearn.backend.services;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.dto.TagCount;
import com.leanLearn.backend.model.dto.TagDTO;
import com.leanLearn.backend.repository.PhraseRepository;
import com.leanLearn.backend.repository.TagRepository;
import com.leanLearn.backend.repository.VociRepository;

/**
 * The tags a user has given their words and phrases: one {@link Tag} per user and name, shared by the words and
 * phrases that have it. A tag exists while a word or phrase has it; the word and phrase services delete the unused
 * ones after a change.
 */
@Service
@Transactional
public class TagService {

    private final TagRepository tagRepository;
    private final VociRepository vociRepository;
    private final PhraseRepository phraseRepository;

    public TagService(TagRepository tagRepository, VociRepository vociRepository, PhraseRepository phraseRepository) {
        this.tagRepository = tagRepository;
        this.vociRepository = vociRepository;
        this.phraseRepository = phraseRepository;
    }

    /** Every tag of the user's words and phrases with how many of each have it, sorted by name. */
    @Transactional(readOnly = true)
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

    /**
     * The user's tags with these names, creating the ones the user does not have yet.
     *
     * @param names normalised, see {@link com.leanLearn.backend.model.Tags}
     */
    public Set<Tag> resolve(String userId, Collection<String> names) {
        if (names.isEmpty()) {
            return Set.of();
        }
        Set<Tag> tags = new HashSet<>(tagRepository.findByUserIdAndNameIn(userId, names));
        for (String name : names) {
            Tag tag = new Tag(userId, name);
            if (!tags.contains(tag)) { // equal by user and name, see Tag
                tags.add(tagRepository.save(tag));
            }
        }
        return tags;
    }

    /** Deletes the user's tags that no word and no phrase has any more, e.g. after an edit or a delete. */
    public void deleteUnused(String userId) {
        tagRepository.deleteUnusedByUserId(userId);
    }
}

package com.leanLearn.backend.services;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.leanLearn.backend.model.dto.CefrImportDTO;
import com.leanLearn.backend.model.entity.CefrWord;
import com.leanLearn.backend.model.entity.Grammar;
import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.entity.Voci;
import com.leanLearn.backend.model.dto.VociRequest;
import com.leanLearn.backend.repository.AppUserRepository;
import com.leanLearn.backend.repository.CefrWordRepository;
import com.leanLearn.backend.repository.VociRepository;

/**
 * Copies words of a shared CEFR list into a user's words, a batch of random ones at a time, so a batch is not all
 * words starting with A. A list word the user already has is
 * matched by its text, not by where it came from: the same original, case and surrounding whitespace ignored, and
 * the same part of speech, where a word without one matches any. Such a word is not added again but filled in with
 * what the list knows and it does not; its level, history and examples stay.
 */
@Service
@Transactional
public class CefrImportService {

    private static final Locale FINNISH = Locale.forLanguageTag("fi");

    private final AppUserRepository appUserRepository;
    private final CefrWordRepository cefrWordRepository;
    private final VociRepository vociRepository;
    private final TagService tagService;
    private final LevelService levelService;
    /** picks the new words */
    private final Random random;

    @Autowired
    public CefrImportService(AppUserRepository appUserRepository, CefrWordRepository cefrWordRepository,
            VociRepository vociRepository, TagService tagService, LevelService levelService) {
        this(appUserRepository, cefrWordRepository, vociRepository, tagService, levelService, new Random());
    }

    /** With a given random, for tests. */
    CefrImportService(AppUserRepository appUserRepository, CefrWordRepository cefrWordRepository,
            VociRepository vociRepository, TagService tagService,
            LevelService levelService, Random random) {
        this.appUserRepository = appUserRepository;
        this.cefrWordRepository = cefrWordRepository;
        this.vociRepository = vociRepository;
        this.tagService = tagService;
        this.levelService = levelService;
        this.random = random;
    }

    /**
     * Adds {@code count} words of the level's list the user does not have yet, picked at random, at level 1 and with
     * the level as a tag, e.g. a1. Every word of the list the user already has is filled in: a missing part of speech,
     * pronunciation or grammar value, the list's translations none of its senses has (after the user's own) and the
     * level's tag. Fewer are added only when fewer are new.
     *
     * @param count how many new words to add, at least 1
     * @return how many words were added and how many the user had were filled in; both 0 for a level without a list
     */
    public CefrImportDTO importWords(String userId, String level, int count) {
        appUserRepository.findLockedById(userId); // one import per user at a time: the next sees what this one adds
        List<CefrWord> list = cefrWordRepository.findByLevelOrderByPosition(level);
        if (list.isEmpty()) {
            return new CefrImportDTO(0, 0);
        }
        Map<String, List<Voci>> byOriginal = new HashMap<>();
        for (Voci voci : vociRepository.findByUserIdOrderByOriginalAsc(userId)) {
            byOriginal.computeIfAbsent(key(voci.getOriginal()), k -> new ArrayList<>()).add(voci);
        }
        Tag tag = tagService.resolve(userId, List.of(Tags.normalise(level))).iterator().next();
        Set<Voci> updated = Collections.newSetFromMap(new IdentityHashMap<>());
        List<CefrWord> fresh = new ArrayList<>();
        for (CefrWord word : list) { // in the list's order, so a word without a part of speech gets the first one
            List<Voci> matches = matches(byOriginal, word);
            if (matches.isEmpty()) {
                fresh.add(word);
            } else {
                for (Voci voci : fillIn(matches, word, tag)) {
                    updated.add(vociRepository.save(voci));
                }
            }
        }
        Collections.shuffle(fresh, random);
        Instant now = Instant.now();
        List<CefrWord> picked = fresh.subList(0, Math.min(count, fresh.size()));
        for (CefrWord word : picked) {
            List<Voci> senses = byOriginal.computeIfAbsent(key(word.getOriginal()), k -> new ArrayList<>());
            senses.add(create(userId, word, tag, nextSensePosition(senses, word.getOriginal()), now));
        }
        if (picked.isEmpty() && updated.isEmpty()) {
            tagService.deleteUnused(userId); // the level's tag, if no word has it
        }
        return new CefrImportDTO(picked.size(), updated.size());
    }

    /** The user's words that are this list word, first sense first. */
    private static List<Voci> matches(Map<String, List<Voci>> byOriginal, CefrWord word) {
        return byOriginal.getOrDefault(key(word.getOriginal()), List.of()).stream()
                .filter(voci -> samePos(voci.getPos(), word.getPos()))
                .sorted(Comparator.comparingInt(Voci::getSensePosition)).toList();
    }

    private Voci create(String userId, CefrWord word, Tag tag, int sensePosition, Instant now) {
        List<Translation> translations = word.getTranslations().stream().limit(VociRequest.MAX_TRANSLATIONS)
                .map(Translation::copy).toList();
        Voci voci = new Voci(userId, word.getOriginal(), word.getPos(), translations, List.of(), now);
        voci.setDictionaryInfo(word.getIpa(), Grammar.copyOf(word.getGrammar()));
        voci.setTags(List.of(tag));
        voci.setSensePosition(sensePosition);
        voci = vociRepository.save(voci);
        levelService.recordFirst(voci, now);
        return voci;
    }

    /**
     * Fills in the senses the user has of a list word, see {@link #importWords}. The translations go to the first
     * sense.
     *
     * @param senses the matching senses, first sense first
     * @return the senses that changed
     */
    private static List<Voci> fillIn(List<Voci> senses, CefrWord word, Tag tag) {
        List<Voci> changed = new ArrayList<>();
        Set<String> known = new HashSet<>();
        senses.forEach(voci -> voci.getTranslations().forEach(t -> known.add(key(t.getText()))));
        for (Voci voci : senses) {
            boolean filled = voci.fillMissing(word.getPos(), word.getIpa(), word.getGrammar());
            if (!voci.getTags().contains(tag) && voci.getTags().size() < Tags.MAX_TAGS) {
                voci.getTags().add(tag);
                filled = true;
            }
            if (voci == senses.getFirst()) {
                for (Translation translation : word.getTranslations()) {
                    if (voci.getTranslations().size() < VociRequest.MAX_TRANSLATIONS
                            && known.add(key(translation.getText()))) {
                        voci.getTranslations().add(translation.copy());
                        filled = true;
                    }
                }
            }
            if (filled) {
                changed.add(voci);
            }
        }
        return changed;
    }

    /** A word without a part of speech matches any. */
    private static boolean samePos(String pos, String listPos) {
        return pos == null || listPos == null || pos.equals(listPos);
    }

    /** The sense position after the user's last word with exactly this original; 0 if there is none. */
    private static int nextSensePosition(List<Voci> senses, String original) {
        return senses.stream().filter(voci -> voci.getOriginal().equals(original))
                .mapToInt(voci -> voci.getSensePosition() + 1).max().orElse(0);
    }

    /** How a text is compared: stripped and lowercased. */
    private static String key(String text) {
        return text.strip().toLowerCase(FINNISH);
    }
}

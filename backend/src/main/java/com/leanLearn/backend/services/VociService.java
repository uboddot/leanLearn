package com.leanLearn.backend.services;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.IntStream;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.entity.Grammar;
import com.leanLearn.backend.model.dto.LevelChangeDTO;
import com.leanLearn.backend.model.PracticeResult;
import com.leanLearn.backend.model.dto.SplitDTO;
import com.leanLearn.backend.model.entity.Tag;
import com.leanLearn.backend.model.Tags;
import com.leanLearn.backend.model.entity.Translation;
import com.leanLearn.backend.model.entity.Voci;
import com.leanLearn.backend.model.dto.VociDTO;
import com.leanLearn.backend.model.dto.VociRequest;
import com.leanLearn.backend.repository.LevelChangeRepository;
import com.leanLearn.backend.repository.VociRepository;

/**
 * The words of a user. A word of another user is treated as if it did not exist. Transactional, so the
 * lazily loaded translations and example sentences can be read while building the DTOs.
 */
@Service
@Transactional
public class VociService {

    private final VociRepository vociRepository;
    private final LevelChangeRepository levelChangeRepository;
    private final LevelService levelService;
    private final TagService tagService;

    public VociService(VociRepository vociRepository, LevelChangeRepository levelChangeRepository,
            LevelService levelService, TagService tagService) {
        this.vociRepository = vociRepository;
        this.levelChangeRepository = levelChangeRepository;
        this.levelService = levelService;
        this.tagService = tagService;
    }

    public List<VociDTO> getAll(String userId) {
        return vociRepository.findByUserIdOrderByOriginalAsc(userId).stream().map(VociDTO::from).toList();
    }

    /** Every level the user's words got, oldest first. Deleted words take their history with them. */
    public List<LevelChangeDTO> getLevelChanges(String userId) {
        return levelChangeRepository.findVociChangesByUserId(userId).stream().map(LevelChangeDTO::from).toList();
    }

    /**
     * The request's values are already stripped, see {@link VociRequest}. Records level 1 as its first level. A word
     * whose original the user has already becomes its last sense.
     */
    public VociDTO create(String userId, VociRequest request) {
        Instant now = Instant.now();
        Voci voci = new Voci(userId, request.original(), request.pos(),
                request.toTranslations(), request.examples(), now);
        voci.setDictionaryInfo(request.ipa(), Grammar.from(request.grammar()));
        voci.setTags(tagService.resolve(userId, request.tags()));
        voci.setSensePosition(vociRepository.nextSensePosition(userId, request.original()));
        voci = vociRepository.save(voci);
        levelService.recordFirst(voci, now);
        return VociDTO.from(voci);
    }

    /**
     * Changes the text, part of speech, pronunciation, grammar, translations, example sentences and tags of a word. The
     * translations are stored in the request's order, so reordering them is an update too. Its level is kept: fixing
     * a typo is not forgetting the word. Renamed to another original, it becomes that word's last sense.
     */
    public VociDTO update(String userId, String id, VociRequest request) {
        Voci voci = find(userId, id);
        if (!voci.getOriginal().equals(request.original())) {
            voci.setSensePosition(vociRepository.nextSensePosition(userId, request.original()));
        }
        voci.setText(request.original(), request.pos(), request.toTranslations(), request.examples());
        voci.setDictionaryInfo(request.ipa(), Grammar.from(request.grammar()));
        voci.setTags(tagService.resolve(userId, request.tags()));
        voci = vociRepository.save(voci);
        tagService.deleteUnused(userId); // a tag it no longer has may have been its last
        return VociDTO.from(voci);
    }

    /**
     * Moves some translations of a word to a new sense of it, which is practised on its own: the same original, part
     * of speech, IPA, grammar, tags and level, the moved translations in their order, no examples and the last sense
     * position. Its level is recorded as its first level change.
     *
     * @param positions the translations to move, from 0; repeats count once
     * @throws ResponseStatusException 400 if a position has no translation or no translation would stay
     */
    public SplitDTO split(String userId, String id, List<Integer> positions) {
        Voci source = findLocked(userId, id);
        List<Translation> translations = source.getTranslations();
        Set<Integer> moving = new TreeSet<>(positions); // in the order of the translations
        if (moving.stream().anyMatch(position -> position < 0 || position >= translations.size())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The word has no translation at a position");
        }
        if (moving.size() == translations.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one translation has to stay");
        }
        List<Translation> moved = moving.stream().map(translations::get).map(VociService::copy).toList();
        List<Translation> kept = IntStream.range(0, translations.size())
                .filter(position -> !moving.contains(position))
                .mapToObj(translations::get)
                .toList();

        Instant now = Instant.now();
        Voci created = new Voci(userId, source.getOriginal(), source.getPos(), moved, List.of(), now);
        created.setDictionaryInfo(source.getIpa(),
                source.getGrammar() == null ? null : Grammar.from(source.getGrammar().toDTO()));
        created.setTags(source.getTags());
        // the same level, set when the source's was, so both are due for practice alike
        created.setLevel(source.getLevel(), source.getLevelChangedAt());
        created.setSensePosition(vociRepository.nextSensePosition(userId, source.getOriginal()));
        created = vociRepository.save(created);
        levelService.recordFirst(created, now);

        source.setText(source.getOriginal(), source.getPos(), kept, List.copyOf(source.getExamples()));
        return new SplitDTO(VociDTO.from(vociRepository.save(source)), VociDTO.from(created));
    }

    /**
     * Undoes a split: appends the translations and example sentences of another sense of the same word that the word
     * lacks, adds its tags, and deletes the other sense with its level history. The word keeps its level.
     *
     * @throws ResponseStatusException 404 if the user lacks one of the words, 400 if they are the same word, have
     *         different originals or together have too many translations, examples or tags
     */
    public VociDTO merge(String userId, String id, String otherId) {
        if (id.equals(otherId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A word cannot be merged with itself");
        }
        // locked in the order of their ids, so two merges of the same senses cannot deadlock
        boolean idFirst = id.compareTo(otherId) < 0;
        Voci first = findLocked(userId, idFirst ? id : otherId);
        Voci second = findLocked(userId, idFirst ? otherId : id);
        Voci voci = idFirst ? first : second;
        Voci other = idFirst ? second : first;
        if (!voci.getOriginal().equals(other.getOriginal())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only senses of the same word can be merged");
        }
        List<Translation> translations = new ArrayList<>(voci.getTranslations());
        Set<String> texts = new HashSet<>(translations.stream().map(Translation::getText).toList());
        other.getTranslations().stream()
                .filter(translation -> texts.add(translation.getText()))
                .map(VociService::copy)
                .forEach(translations::add);
        List<String> examples = new ArrayList<>(voci.getExamples());
        other.getExamples().stream().filter(example -> !examples.contains(example)).forEach(examples::add);
        Set<Tag> tags = new HashSet<>(voci.getTags());
        tags.addAll(other.getTags());
        if (translations.size() > VociRequest.MAX_TRANSLATIONS || examples.size() > VociRequest.MAX_EXAMPLES
                || tags.size() > Tags.MAX_TAGS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Together the senses have more than "
                    + VociRequest.MAX_TRANSLATIONS + " translations, " + VociRequest.MAX_EXAMPLES + " examples or "
                    + Tags.MAX_TAGS + " tags");
        }
        voci.setText(voci.getOriginal(), voci.getPos(), translations, examples);
        voci.setTags(tags);
        vociRepository.delete(other);
        return VociDTO.from(vociRepository.save(voci));
    }

    /**
     * Adds an example sentence after the word's others; a sentence the word has already is not added twice.
     *
     * @param sentence already stripped, see {@link com.leanLearn.backend.model.NewExampleRequest}
     * @throws ResponseStatusException 400 if the word has the most examples a word may have
     */
    public VociDTO addExample(String userId, String id, String sentence) {
        Voci voci = findLocked(userId, id);
        List<String> examples = new ArrayList<>(voci.getExamples());
        if (examples.contains(sentence)) {
            return VociDTO.from(voci);
        }
        if (examples.size() >= VociRequest.MAX_EXAMPLES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A word has at most " + VociRequest.MAX_EXAMPLES + " examples");
        }
        examples.add(sentence);
        voci.setText(voci.getOriginal(), voci.getPos(), List.copyOf(voci.getTranslations()), examples);
        return VociDTO.from(vociRepository.save(voci));
    }

    private static Translation copy(Translation translation) {
        return new Translation(translation.getText(), translation.getNote(), translation.getLabels());
    }

    /** Deletes the word with its level history, and tags no other word or phrase has. */
    public void delete(String userId, String id) {
        vociRepository.delete(find(userId, id));
        tagService.deleteUnused(userId);
    }

    /** Applies a practice answer to the word, see {@link LevelService#practice}. */
    public VociDTO practice(String userId, String id, PracticeResult result) {
        Voci voci = find(userId, id);
        levelService.practice(voci, result);
        return VociDTO.from(vociRepository.save(voci));
    }

    /** Like {@link #find}, but locks the word until the transaction ends, for changes built from what it has. */
    private Voci findLocked(String userId, String id) {
        return vociRepository.findLockedByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + id));
    }

    private Voci find(String userId, String id) {
        return vociRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + id));
    }
}

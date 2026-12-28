package com.leanLearn.backend.services;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.leanLearn.backend.config.CacheConfig;
import com.leanLearn.backend.model.dto.DictionaryEntryDTO;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.dto.SenseDTO;
import com.leanLearn.backend.model.dto.TranslationGroupDTO;
import com.leanLearn.backend.model.dto.VerbInfoDTO;
import com.leanLearn.backend.model.dto.VociRequest;
import com.leanLearn.backend.model.dto.WordFormDTO;
import com.leanLearn.backend.model.dto.WordFormsDTO;
import org.jspecify.annotations.Nullable;

/**
 * {@link DictionaryService} backed by <a href="https://wiktapi.dev">wiktapi.dev</a> (Wiktionary data).
 *
 * <p>A lookup fetches the word's entry. Senses tagged {@code form-of} point to their lemma, whose definitions are
 * fetched next, because only the lemma carries the meanings and the part of speech. Each entry also gets the lemma's
 * pronunciation and, for Finnish, its grammar from the declension or conjugation table; if those cannot be loaded the
 * entry has none, the lookup still works. Forms come from the declension and conjugation tables of a lemma's entry;
 * for Finnish verbs they also give the group, stem and past participle ({@link FinnishVerbs}). Many inflected forms
 * have no entry of their own; for those an LLM may guess the lemma ({@link LemmaGuesser}), which counts only if its
 * forms contain the word. Translations come from the "Translations" tables of a word's entry, e.g. English "house"
 * into Finnish. Results are cached; empty results and upstream errors are not.
 */
@Service
public class WiktapiDictionaryService implements DictionaryService {

    private static final Logger LOG = LoggerFactory.getLogger(WiktapiDictionaryService.class);

    private static final String FORM_OF = "form-of";
    private static final String MISSING_FORM = "-";
    private static final Set<String> TABLE_SOURCES = Set.of("declension", "conjugation");
    private static final String CLASS = "class";
    /** Tags of table entries that describe the table instead of being a form, e.g. the inflection class. */
    private static final Set<String> TABLE_META_TAGS =
            Set.of("table-tags", "inflection-template", CLASS, "error-unrecognized-form");
    private static final String FINNISH = "fi";
    private static final String VERB = "verb";
    private static final Set<String> GENITIVE = Set.of("genitive", "singular");
    private static final Set<String> PARTITIVE = Set.of("partitive", "singular");
    private static final Set<String> PLURAL_PARTITIVE = Set.of("partitive", "plural");
    private static final int MAX_KOTUS_TYPE = 99;
    /** a word is rarely a form of more lemmas; each costs up to three upstream requests */
    private static final int MAX_LEMMAS = 3;
    private static final int MAX_IPA_LENGTH = 100;
    /** a common word has dozens of senses; more groups or words than these are no use in a search result */
    private static final int MAX_TRANSLATION_GROUPS = 30;
    private static final int MAX_TRANSLATIONS_PER_GROUP = 10;
    /** as long as a word the lookup accepts */
    private static final int MAX_TRANSLATION_LENGTH = 100;
    private static final Set<String> DOT_SEGMENTS = Set.of(".", "..");
    /** Empty results are not cached, so unknown words cannot fill the cache; it only grows with real words. */
    private static final String UNLESS_EMPTY = "#result.isEmpty()";
    private static final String GUESSING_KEY = "{#lang, #word, #guessingUserId != null}";

    private final RestClient restClient;
    private final String edition;
    private final LemmaGuesser lemmaGuesser;

    public WiktapiDictionaryService(RestClient wiktapiRestClient,
                                    @Value("${app.dictionary.wiktapi.edition}") String edition,
                                    LemmaGuesser lemmaGuesser) {
        this.restClient = wiktapiRestClient;
        this.edition = edition;
        this.lemmaGuesser = lemmaGuesser;
    }

    @Override
    // shared by all users: the key holds whether guessing is allowed, not who guesses
    @Cacheable(cacheNames = CacheConfig.DICTIONARY, key = GUESSING_KEY, unless = UNLESS_EMPTY)
    public List<DictionaryEntryDTO> lookup(String lang, String word, @Nullable String guessingUserId) {
        List<DictionaryEntryDTO> result =
                fetch(WordResponse.class, "/v1/{edition}/word/{word}?lang={lang}", word, lang)
                        .map(response -> entries(lang, word, response))
                        .orElse(List.of());
        return result.isEmpty() && guessingUserId != null ? guessedEntries(guessingUserId, lang, word) : result;
    }

    /** The entries of a word's own dictionary page: its meanings if it is a lemma, plus the lemmas it is a form of. */
    private List<DictionaryEntryDTO> entries(String lang, String word, WordResponse response) {
        String language = Locale.forLanguageTag(lang).getDisplayLanguage(Locale.ENGLISH); // fi -> Finnish
        boolean isLemma = false;
        Map<String, Set<String>> formsByLemma = new LinkedHashMap<>();
        for (Entry entry : orEmpty(response.entries())) {
            for (Sense sense : orEmpty(entry.senses())) {
                Optional<String> lemma = lemmaOf(sense, language);
                if (lemma.isPresent()) {
                    formsByLemma.computeIfAbsent(lemma.get(), l -> new LinkedHashSet<>())
                            .add(describeForm(sense, lemma.get()));
                } else {
                    isLemma = true;
                }
            }
        }

        Set<String> lemmas = formsByLemma.keySet();
        List<DictionaryEntryDTO> result = new ArrayList<>();
        if (isLemma) {
            result.addAll(definitions(lang, word, word, List.of(), lemmas,
                    () -> ipaOf(response), () -> formTables(lang, word)));
        }
        formsByLemma.entrySet().stream().limit(MAX_LEMMAS).forEach(lemmaForms -> {
            String lemma = lemmaForms.getKey();
            result.addAll(definitions(lang, word, lemma, List.copyOf(lemmaForms.getValue()), lemmas,
                    () -> lemmaIpa(lang, lemma), () -> formTables(lang, lemma)));
        });
        return result;
    }

    /**
     * Entries for a word without its own dictionary page, e.g. Finnish "hassulta": the {@link LemmaGuesser} names
     * candidate lemmas, and a candidate counts only if the word is in its declension or conjugation table. The
     * matching table cells say which form the word is, e.g. "ablative singular".
     */
    private List<DictionaryEntryDTO> guessedEntries(String userId, String lang, String word) {
        List<DictionaryEntryDTO> result = new ArrayList<>();
        for (String lemma : lemmaGuesser.guess(userId, lang, word)) {
            List<PosForms> tables = formTables(lang, lemma);
            List<String> forms = wordForms(lang, lemma, tables).stream()
                    .flatMap(table -> table.forms().stream())
                    .filter(form -> spells(form.form(), word))
                    .map(form -> String.join(" ", form.tags()))
                    .distinct()
                    .toList();
            if (!forms.isEmpty()) {
                result.addAll(definitions(lang, word, lemma, forms, Set.of(lemma),
                        () -> lemmaIpa(lang, lemma), () -> tables));
            }
        }
        return result;
    }

    /**
     * Whether a typed word is a form: exactly, or typed in lower case (e.g. "helsingistä" for "Helsingistä"). Other
     * case variants do not match, so "HASSULTA", "hAssulta", ... cannot each fill the cache and each cost an LLM call.
     */
    private static boolean spells(String form, String word) {
        return form.equals(word) || word.equals(word.toLowerCase(Locale.ROOT)) && form.equalsIgnoreCase(word);
    }

    @Override
    @Cacheable(cacheNames = CacheConfig.FORMS, unless = UNLESS_EMPTY)
    public List<WordFormsDTO> forms(String lang, String word) {
        return wordForms(lang, word, fetchForms(lang, word));
    }

    @Override
    @Cacheable(cacheNames = CacheConfig.TRANSLATIONS, key = "{#source, #target, #word}", unless = UNLESS_EMPTY)
    public List<TranslationGroupDTO> translations(String source, String target, String word) {
        @Nullable List<TranslationTable> tables =
                fetch(TranslationsResponse.class, "/v1/{edition}/word/{word}/translations?lang={lang}", word, source)
                        .map(TranslationsResponse::translations)
                        .orElse(null);
        Map<GroupKey, Set<String>> wordsByGroup = new LinkedHashMap<>();
        for (TranslationTable table : orEmpty(tables)) {
            if (table.pos() != null && table.pos().length() > VociRequest.MAX_POS_LENGTH) {
                continue; // could not be saved as a word
            }
            for (TranslationItem item : orEmpty(table.translations())) {
                if (!target.equals(item.languageCode()) || item.word() == null || item.word().isBlank()
                        || item.word().strip().length() > MAX_TRANSLATION_LENGTH) {
                    continue; // a longer word could not be looked up
                }
                @Nullable String sense = item.sense() == null || item.sense().isBlank() ? null : item.sense().strip();
                if (sense != null && sense.length() > Glosses.MAX_LENGTH) {
                    sense = sense.substring(0, Glosses.MAX_LENGTH);
                }
                GroupKey key = new GroupKey(table.pos(), sense);
                Set<String> words = wordsByGroup.get(key);
                if (words == null) {
                    if (wordsByGroup.size() == MAX_TRANSLATION_GROUPS) {
                        continue;
                    }
                    words = new LinkedHashSet<>();
                    wordsByGroup.put(key, words);
                }
                if (words.size() < MAX_TRANSLATIONS_PER_GROUP) {
                    words.add(item.word().strip());
                }
            }
        }
        return wordsByGroup.entrySet().stream()
                .map(group -> new TranslationGroupDTO(group.getKey().pos(), group.getKey().sense(),
                        List.copyOf(group.getValue())))
                .toList();
    }

    /** The raw table rows of a word per part of speech; empty if it has none. Throws on upstream errors. */
    private List<PosForms> fetchForms(String lang, String word) {
        return orEmpty(fetch(FormsResponse.class, "/v1/{edition}/word/{word}/forms?lang={lang}", word, lang)
                .map(FormsResponse::forms).orElse(null));
    }

    /** Like {@link #fetchForms}, but an upstream error gives no tables: a lookup must not fail over its grammar. */
    private List<PosForms> formTables(String lang, String word) {
        try {
            return fetchForms(lang, word);
        } catch (ResponseStatusException e) {
            LOG.warn("No grammar for '{}' ({}): its forms could not be loaded", word, lang);
            return List.of();
        }
    }

    private static List<WordFormsDTO> wordForms(String lang, String word, List<PosForms> tables) {
        List<WordFormsDTO> result = new ArrayList<>();
        for (PosForms posForms : tables) {
            List<WordFormDTO> forms = tableForms(posForms);
            if (!forms.isEmpty()) {
                @Nullable VerbInfoDTO verb = FINNISH.equals(lang) && VERB.equals(posForms.pos())
                        ? finnishVerbInfo(orEmpty(posForms.forms()), forms)
                        : null;
                result.add(new WordFormsDTO(word, posForms.pos(), forms, verb));
            }
        }
        return result;
    }

    /** The cells of a part of speech's tables, without metadata and without the repeats Wiktionary has. */
    private static List<WordFormDTO> tableForms(PosForms posForms) {
        return orEmpty(posForms.forms()).stream()
                .filter(WiktapiDictionaryService::isTableForm)
                .map(form -> new WordFormDTO(form.form(), form.tags()))
                .distinct()
                .toList();
    }

    /**
     * Group, stem and past participle of a Finnish verb. The Kotus type comes from the table's class entry (e.g.
     * "64/juoda"), which is metadata and so only in the raw rows; the rest comes from the table cells.
     *
     * @return null if none of them can be found
     */
    private static @Nullable VerbInfoDTO finnishVerbInfo(List<Form> rows, List<WordFormDTO> forms) {
        Integer kotusType = kotusType(rows);
        Integer group = kotusType == null ? null : FinnishVerbs.group(kotusType).orElse(null);
        String stem = FinnishVerbs.firstPersonSingular(forms).flatMap(FinnishVerbs::stem).orElse(null);
        String pastParticiple = FinnishVerbs.pastParticiple(forms).orElse(null);
        if (kotusType == null && stem == null && pastParticiple == null) {
            return null;
        }
        return new VerbInfoDTO(kotusType, group, stem, pastParticiple);
    }

    /** The Kotus type of the table's class entry, e.g. 1 for "1/valo" or 64 for "64/juoda"; null if there is none. */
    private static @Nullable Integer kotusType(List<Form> rows) {
        return rows.stream()
                .filter(row -> row.source() != null && TABLE_SOURCES.contains(row.source())
                        && orEmpty(row.tags()).contains(CLASS))
                .map(row -> FinnishVerbs.kotusType(row.form()))
                .flatMap(Optional::stream)
                .findFirst()
                .orElse(null);
    }

    /**
     * The grammar of a Finnish lemma for one part of speech: for a verb its group, stem and past participle, for
     * other parts of speech the genitive, partitive and plural partitive, and for both the Kotus type.
     *
     * @return null for other languages, a part of speech without tables, or if nothing could be found
     */
    private static @Nullable GrammarDTO grammar(String lang, String pos, List<PosForms> tables) {
        if (!FINNISH.equals(lang)) {
            return null;
        }
        List<Form> rows = tables.stream()
                .filter(table -> Objects.equals(table.pos(), pos))
                .flatMap(table -> orEmpty(table.forms()).stream())
                .toList();
        if (rows.isEmpty()) {
            return null;
        }
        List<WordFormDTO> forms = tableForms(new PosForms(pos, rows));
        Integer kotusType = kotusType(rows);
        if (kotusType != null && (kotusType < 1 || kotusType > MAX_KOTUS_TYPE)) {
            kotusType = null;
        }
        if (VERB.equals(pos)) {
            VerbInfoDTO verb = finnishVerbInfo(rows, forms);
            return verb == null ? null : new GrammarDTO(kotusType, verb.group(), cut(verb.stem()),
                    cut(verb.pastParticiple()), null, null, null).orNull();
        }
        return new GrammarDTO(kotusType, null, null, null, formTagged(forms, GENITIVE), formTagged(forms, PARTITIVE),
                formTagged(forms, PLURAL_PARTITIVE)).orNull();
    }

    /**
     * The forms tagged exactly so, e.g. "talon" for genitive singular; alternatives are joined with "/" (omenoita/
     * omenia). Possessive and other longer tag sets do not match.
     */
    private static @Nullable String formTagged(List<WordFormDTO> forms, Set<String> tags) {
        List<String> matches = forms.stream()
                .filter(form -> form.tags().size() == tags.size() && tags.containsAll(form.tags()))
                .map(WordFormDTO::form)
                .distinct()
                .toList();
        if (matches.isEmpty()) {
            return null;
        }
        String joined = String.join("/", matches);
        return joined.length() <= GrammarDTO.MAX_FORM_LENGTH ? joined : cut(matches.getFirst());
    }

    private static @Nullable String cut(@Nullable String form) {
        return form == null || form.length() <= GrammarDTO.MAX_FORM_LENGTH
                ? form
                : form.substring(0, GrammarDTO.MAX_FORM_LENGTH);
    }

    /** The first IPA transcription of a word's page, e.g. "/ˈtɑlo/"; null if it has none. */
    private static @Nullable String ipaOf(WordResponse response) {
        return orEmpty(response.entries()).stream()
                .flatMap(entry -> orEmpty(entry.sounds()).stream())
                .map(Sound::ipa)
                .filter(ipa -> ipa != null && !ipa.isBlank() && ipa.length() <= MAX_IPA_LENGTH)
                .map(String::strip)
                .findFirst()
                .orElse(null);
    }

    /** The IPA of a lemma's own page; null if it has none or the page cannot be loaded. */
    private @Nullable String lemmaIpa(String lang, String lemma) {
        try {
            return fetch(WordResponse.class, "/v1/{edition}/word/{word}?lang={lang}", lemma, lang)
                    .map(WiktapiDictionaryService::ipaOf)
                    .orElse(null);
        } catch (ResponseStatusException e) {
            LOG.warn("No pronunciation for '{}' ({}): its entry could not be loaded", lemma, lang);
            return null;
        }
    }

    /** Whether a form is a cell of a declension or conjugation table, not table metadata or a missing form. */
    private static boolean isTableForm(Form form) {
        List<String> tags = orEmpty(form.tags());
        return form.source() != null
                && TABLE_SOURCES.contains(form.source())
                && !tags.isEmpty()
                && tags.stream().noneMatch(TABLE_META_TAGS::contains)
                && form.form() != null
                && !form.form().isBlank()
                && !MISSING_FORM.equals(form.form());
    }

    /**
     * The lemma a sense is an inflected form of, if it is one. Usually the sense is tagged {@code form-of}, but some
     * Wiktionary entries only say so in the gloss, e.g. "first-person singular present indicative of etsiä", with a
     * link to the lemma's entry in the same language ({@code etsiä#Finnish}).
     */
    private static Optional<String> lemmaOf(Sense sense, String language) {
        if (isFormOf(sense) && !orEmpty(sense.formOf()).isEmpty()) {
            return Optional.of(sense.formOf().getFirst().word());
        }
        return orEmpty(sense.links()).stream()
                .filter(link -> link.size() >= 2 && link.get(1).equals(link.get(0) + "#" + language))
                .map(List::getFirst)
                .filter(target -> glossesFormOf(sense, Set.of(target)))
                .findFirst();
    }

    /** Whether a gloss reads "... of X" for one of the lemmas, i.e. describes a form instead of a meaning. */
    private static boolean glossesFormOf(Sense sense, Set<String> lemmas) {
        return orEmpty(sense.glosses()).stream()
                .anyMatch(gloss -> lemmas.stream().anyMatch(lemma -> gloss.endsWith(" of " + lemma)));
    }

    /**
     * One entry per part of speech of the lemma that has real meanings. Form-of senses are dropped: tagged ones, and
     * untagged ones describing a form of one of {@code formLemmas} (the definitions endpoint has no links). The IPA
     * and the tables for the grammar are only loaded if there is an entry.
     */
    private List<DictionaryEntryDTO> definitions(String lang, String word, String lemma, List<String> forms,
                                                 Set<String> formLemmas, Supplier<@Nullable String> ipa,
                                                 Supplier<List<PosForms>> tables) {
        Optional<DefinitionsResponse> response =
                fetch(DefinitionsResponse.class, "/v1/{edition}/word/{word}/definitions?lang={lang}", lemma, lang);
        Map<String, List<SenseDTO>> sensesByPos = new LinkedHashMap<>();
        for (PosDefinitions definitions : orEmpty(response.map(DefinitionsResponse::definitions).orElse(null))) {
            List<SenseDTO> senses = orEmpty(definitions.senses()).stream()
                    .filter(sense -> !isFormOf(sense) && !glossesFormOf(sense, formLemmas))
                    .filter(sense -> !orEmpty(sense.glosses()).isEmpty() && sense.glosses().getLast() != null)
                    // nested glosses go from general to specific
                    .map(sense -> Glosses.sense(sense.glosses().getLast(), sense.tags()))
                    .distinct()
                    .toList();
            // two etymologies can share a part of speech; their meanings go into one entry
            senses.forEach(sense -> {
                List<SenseDTO> ofPos = sensesByPos.computeIfAbsent(definitions.pos(), pos -> new ArrayList<>());
                if (!ofPos.contains(sense)) {
                    ofPos.add(sense);
                }
            });
        }
        if (sensesByPos.isEmpty()) {
            return List.of();
        }
        String pronunciation = ipa.get();
        List<PosForms> posTables = FINNISH.equals(lang) ? tables.get() : List.of(); // grammar is only for Finnish
        List<DictionaryEntryDTO> result = new ArrayList<>();
        sensesByPos.forEach((pos, senses) -> result.add(new DictionaryEntryDTO(word, lemma, pos, forms, pronunciation,
                senses, grammar(lang, pos, posTables))));
        return result;
    }

    /** "illative singular of talo" becomes "illative singular"; falls back to the grammatical tags. */
    private static String describeForm(Sense sense, String lemma) {
        String suffix = " of " + lemma;
        for (String gloss : orEmpty(sense.glosses())) {
            if (gloss.endsWith(suffix) && gloss.length() > suffix.length()) {
                return gloss.substring(0, gloss.length() - suffix.length());
            }
        }
        return String.join(" ", orEmpty(sense.tags()).stream().filter(tag -> !FORM_OF.equals(tag)).toList());
    }

    private static boolean isFormOf(Sense sense) {
        return orEmpty(sense.tags()).contains(FORM_OF);
    }

    private <T> Optional<T> fetch(Class<T> type, String uri, String word, String lang) {
        if (DOT_SEGMENTS.contains(word)) {
            return Optional.empty(); // not encoded in the URI, so they would move up the upstream path
        }
        try {
            return Optional.ofNullable(restClient.get().uri(uri, edition, word, lang).retrieve().body(type));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Dictionary lookup failed", e);
        }
    }

    private static <T> List<T> orEmpty(@Nullable List<T> list) {
        return list == null ? List.of() : list;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record WordResponse(List<Entry> entries) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Entry(List<Sense> senses, List<Sound> sounds) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Sound(String ipa) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Sense(List<String> glosses, List<String> tags, @JsonProperty("form_of") List<FormOf> formOf,
                         List<List<String>> links) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record FormOf(String word) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record DefinitionsResponse(List<PosDefinitions> definitions) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record PosDefinitions(String pos, List<Sense> senses) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record TranslationsResponse(List<TranslationTable> translations) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record TranslationTable(String pos, List<TranslationItem> translations) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record TranslationItem(String code, @JsonProperty("lang_code") String langCode, String sense,
                                   String word) {

        /** The language of the translation: Wiktionary gives it in {@code code}, some items only in lang_code. */
        String languageCode() {
            return code != null ? code : langCode;
        }
    }

    /** A part of speech and sense; translations sharing both form one group. */
    private record GroupKey(String pos, @Nullable String sense) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record FormsResponse(List<PosForms> forms) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record PosForms(String pos, List<Form> forms) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Form(String form, List<String> tags, String source) {
    }
}

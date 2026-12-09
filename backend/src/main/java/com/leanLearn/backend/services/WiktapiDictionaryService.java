package com.leanLearn.backend.services;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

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
import com.leanLearn.backend.model.DictionaryEntryDTO;

/**
 * {@link DictionaryService} backed by <a href="https://wiktapi.dev">wiktapi.dev</a> (Wiktionary data).
 *
 * <p>A lookup fetches the word's entry. Senses tagged {@code form-of} point to their lemma, whose definitions are
 * fetched next, because only the lemma carries the meanings and the part of speech. Results are cached, upstream
 * errors are not.
 */
@Service
public class WiktapiDictionaryService implements DictionaryService {

    private static final String FORM_OF = "form-of";

    private final RestClient restClient;
    private final String edition;

    public WiktapiDictionaryService(RestClient wiktapiRestClient,
                                    @Value("${app.dictionary.wiktapi.edition}") String edition) {
        this.restClient = wiktapiRestClient;
        this.edition = edition;
    }

    @Override
    @Cacheable(CacheConfig.DICTIONARY)
    public List<DictionaryEntryDTO> lookup(String lang, String word) {
        Optional<WordResponse> response = fetch(WordResponse.class, "/v1/{edition}/word/{word}?lang={lang}", word, lang);
        if (response.isEmpty()) {
            return List.of();
        }

        boolean isLemma = false;
        Map<String, Set<String>> formsByLemma = new LinkedHashMap<>();
        for (Entry entry : orEmpty(response.get().entries())) {
            for (Sense sense : orEmpty(entry.senses())) {
                if (isFormOf(sense) && !orEmpty(sense.formOf()).isEmpty()) {
                    String lemma = sense.formOf().getFirst().word();
                    formsByLemma.computeIfAbsent(lemma, l -> new LinkedHashSet<>()).add(describeForm(sense, lemma));
                } else {
                    isLemma = true;
                }
            }
        }

        List<DictionaryEntryDTO> result = new ArrayList<>();
        if (isLemma) {
            result.addAll(definitions(lang, word, word, List.of()));
        }
        formsByLemma.forEach((lemma, forms) -> result.addAll(definitions(lang, word, lemma, List.copyOf(forms))));
        return result;
    }

    /** One entry per part of speech of the lemma that has real meanings (not only form-of senses). */
    private List<DictionaryEntryDTO> definitions(String lang, String word, String lemma, List<String> forms) {
        Optional<DefinitionsResponse> response =
                fetch(DefinitionsResponse.class, "/v1/{edition}/word/{word}/definitions?lang={lang}", lemma, lang);
        List<DictionaryEntryDTO> result = new ArrayList<>();
        for (PosDefinitions definitions : orEmpty(response.map(DefinitionsResponse::definitions).orElse(null))) {
            List<String> glosses = orEmpty(definitions.senses()).stream()
                    .filter(sense -> !isFormOf(sense))
                    .map(sense -> orEmpty(sense.glosses()))
                    .filter(senseGlosses -> !senseGlosses.isEmpty())
                    .map(List::getLast) // nested glosses go from general to specific
                    .distinct()
                    .toList();
            if (!glosses.isEmpty()) {
                result.add(new DictionaryEntryDTO(word, lemma, definitions.pos(), forms, glosses));
            }
        }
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
        try {
            return Optional.ofNullable(restClient.get().uri(uri, edition, word, lang).retrieve().body(type));
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Dictionary lookup failed", e);
        }
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record WordResponse(List<Entry> entries) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Entry(List<Sense> senses) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Sense(List<String> glosses, List<String> tags, @JsonProperty("form_of") List<FormOf> formOf) {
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
}

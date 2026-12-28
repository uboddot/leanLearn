package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.dto.DictionaryEntryDTO;
import com.leanLearn.backend.model.dto.GrammarDTO;
import com.leanLearn.backend.model.dto.SenseDTO;
import com.leanLearn.backend.model.dto.TranslationGroupDTO;
import com.leanLearn.backend.model.dto.VerbInfoDTO;
import com.leanLearn.backend.model.dto.WordFormDTO;
import com.leanLearn.backend.model.dto.WordFormsDTO;

class WiktapiDictionaryServiceTest {

    static final String BASE = "https://wiktapi.test";

    // trimmed real responses of api.wiktapi.dev
    static final String TALOON = """
            {"word":"taloon","edition":"en","entries":[{"senses":[{"glosses":["illative singular of talo"],
            "tags":["form-of","illative","singular"],"form_of":[{"word":"talo"}]}],"sounds":[],"forms":[]}]}
            """;
    static final String TALO_DEFINITIONS = """
            {"word":"talo","edition":"en","definitions":[{"pos":"noun","lang_code":"fi","senses":[
            {"glosses":["house (building meant to serve as a human abode)"],"examples":[],"tags":[]},
            {"glosses":["building"],"examples":[],"tags":["broadly"]}]}]}
            """;

    static final String HASSU_FORMS = """
            {"forms":[{"pos":"adj","forms":[
            {"form":"hassu","tags":["nominative","singular"],"source":"declension"},
            {"form":"hassulta","tags":["ablative","singular"],"source":"declension"}]}]}
            """;
    static final String HASSU_DEFINITIONS = """
            {"definitions":[{"pos":"adj","senses":[{"glosses":["funny, silly"],"tags":[]}]}]}
            """;

    private final LemmaGuesser lemmaGuesser = mock(LemmaGuesser.class);
    private MockRestServiceServer server;
    private WiktapiDictionaryService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE);
        // a lookup also asks for the lemma's page (IPA) and forms (grammar); their order is no concern here
        server = MockRestServiceServer.bindTo(builder).ignoreExpectOrder(true).build();
        service = new WiktapiDictionaryService(builder.build(), "en", lemmaGuesser);
    }

    private void notFound(String path) {
        server.expect(requestTo(BASE + path)).andRespond(withResourceNotFound());
    }

    /** The lemma has no forms, so no grammar; a lemma looked up through one of its forms also has no own page. */
    private void noGrammar(String encodedLemma, boolean viaForm) {
        notFound("/v1/en/word/" + encodedLemma + "/forms?lang=fi");
        if (viaForm) {
            notFound("/v1/en/word/" + encodedLemma + "?lang=fi");
        }
    }

    /** An entry without IPA and grammar whose senses have no labels. */
    private static DictionaryEntryDTO entry(String word, String lemma, String pos, List<String> forms,
                                            String... glosses) {
        return new DictionaryEntryDTO(word, lemma, pos, forms, null,
                Stream.of(glosses).map(gloss -> Glosses.sense(gloss, List.of())).toList(), null);
    }

    private void respond(String path, String json) {
        server.expect(requestTo(BASE + path)).andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
    }

    @Test
    void resolvesInflectedFormToLemma() {
        respond("/v1/en/word/taloon?lang=fi", TALOON);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        noGrammar("talo", true);

        List<DictionaryEntryDTO> result = service.lookup("fi", "taloon", null);

        assertThat(result).containsExactly(entry("taloon", "talo", "noun",
                List.of("illative singular"), "house (building meant to serve as a human abode)", "building"));
        server.verify();
    }

    @Test
    void lemmaIsReturnedWithoutForms() {
        respond("/v1/en/word/talo?lang=fi", """
                {"word":"talo","entries":[{"senses":[{"glosses":["house"]}]}]}
                """);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        noGrammar("talo", false);

        List<DictionaryEntryDTO> result = service.lookup("fi", "talo", null);

        assertThat(result).singleElement().satisfies(entry -> {
            assertThat(entry.lemma()).isEqualTo("talo");
            assertThat(entry.forms()).isEmpty();
            assertThat(entry.pos()).isEqualTo("noun");
        });
    }

    @Test
    void verbFormKeepsWiktionaryWordingAndNonAsciiIsEncoded() {
        respond("/v1/en/word/menev%C3%A4t?lang=fi", """
                {"entries":[{"senses":[{"glosses":["third-person plural present indicative of mennä"],
                "tags":["form-of","indicative","plural","present","third-person"],"form_of":[{"word":"mennä"}]}]}]}
                """);
        respond("/v1/en/word/menn%C3%A4/definitions?lang=fi", """
                {"definitions":[{"pos":"verb","senses":[{"glosses":["to go"],"tags":[]}]}]}
                """);
        noGrammar("menn%C3%A4", true);

        List<DictionaryEntryDTO> result = service.lookup("fi", "menevät", null);

        assertThat(result).containsExactly(entry("menevät", "mennä", "verb",
                List.of("third-person plural present indicative"), "to go"));
    }

    @Test
    void untaggedVerbFormIsResolvedByItsLinkToTheLemma() {
        // etsin is a noun (viewfinder) and, without a form-of tag, a form of etsiä
        respond("/v1/en/word/etsin?lang=fi", """
                {"entries":[
                {"senses":[{"links":[["viewfinder","viewfinder"]],"glosses":["viewfinder"]}]},
                {"senses":[{"links":[["etsiä","etsiä#Finnish"]],
                "glosses":["first-person singular present/past indicative of etsiä"]}]}]}
                """);
        respond("/v1/en/word/etsin/definitions?lang=fi", """
                {"definitions":[
                {"pos":"noun","senses":[{"glosses":["viewfinder"],"tags":[]}]},
                {"pos":"verb","senses":[{"glosses":["first-person singular present/past indicative of etsiä"],
                "tags":[]}]}]}
                """);
        respond("/v1/en/word/etsi%C3%A4/definitions?lang=fi", """
                {"definitions":[{"pos":"verb","senses":[{"glosses":["to look for, seek, search (for)"],
                "tags":["transitive"]}]}]}
                """);
        noGrammar("etsin", false);
        noGrammar("etsi%C3%A4", true);

        List<DictionaryEntryDTO> result = service.lookup("fi", "etsin", null);

        assertThat(result).containsExactly(
                entry("etsin", "etsin", "noun", List.of(), "viewfinder"),
                new DictionaryEntryDTO("etsin", "etsiä", "verb",
                        List.of("first-person singular present/past indicative"), null,
                        List.of(new SenseDTO("to look for, seek, search", "for", List.of("transitive"))), null));
        server.verify();
    }

    @Test
    void glossEndingInOfAnEnglishLinkIsAMeaning() {
        // "kind of tree" links to the English entry, so it is no form of "tree"
        respond("/v1/en/word/puulaji?lang=fi", """
                {"entries":[{"senses":[{"links":[["tree","tree"]],"glosses":["kind of tree"]}]}]}
                """);
        respond("/v1/en/word/puulaji/definitions?lang=fi", """
                {"definitions":[{"pos":"noun","senses":[{"glosses":["kind of tree"],"tags":[]}]}]}
                """);
        noGrammar("puulaji", false);

        assertThat(service.lookup("fi", "puulaji", null)).containsExactly(
                entry("puulaji", "puulaji", "noun", List.of(), "kind of tree"));
    }

    @Test
    void severalFormsOfOneLemmaAreMerged() {
        respond("/v1/en/word/talot?lang=fi", """
                {"entries":[{"senses":[
                {"glosses":["nominative plural of talo"],"tags":["form-of","nominative","plural"],
                "form_of":[{"word":"talo"}]},
                {"glosses":["accusative plural of talo"],"tags":["form-of","accusative","plural"],
                "form_of":[{"word":"talo"}]}]}]}
                """);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        noGrammar("talo", true);

        List<DictionaryEntryDTO> result = service.lookup("fi", "talot", null);

        assertThat(result).singleElement()
                .satisfies(entry -> assertThat(entry.forms()).containsExactly("nominative plural", "accusative plural"));
    }

    @Test
    void formWithoutMatchingGlossFallsBackToTags() {
        respond("/v1/en/word/kuusi?lang=fi", """
                {"entries":[{"senses":[{"glosses":["inflection of kuu:","possessive form"],
                "tags":["form-of","possessive","second-person","singular"],
                "form_of":[{"word":"kuu"},{"word":"nominative/genitive singular"}]}]}]}
                """);
        respond("/v1/en/word/kuu/definitions?lang=fi", """
                {"definitions":[{"pos":"noun","senses":[{"glosses":["moon"],"tags":[]},
                {"glosses":["inflection of kuu:"],"tags":["form-of"]}]}]}
                """);
        noGrammar("kuu", true);

        List<DictionaryEntryDTO> result = service.lookup("fi", "kuusi", null);

        assertThat(result).containsExactly(entry("kuusi", "kuu", "noun",
                List.of("possessive second-person singular"), "moon"));
    }

    @Test
    void unknownWordGivesEmptyList() {
        server.expect(requestTo(BASE + "/v1/en/word/xyzzy?lang=fi")).andRespond(withResourceNotFound());

        assertThat(service.lookup("fi", "xyzzy", null)).isEmpty();
        verify(lemmaGuesser, never()).guess(any(), any(), any());
    }

    @Test
    void guessedLemmaIsUsedForAWordWithoutEntry() {
        server.expect(requestTo(BASE + "/v1/en/word/hassulta?lang=fi")).andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "hassulta")).thenReturn(List.of("hassu"));
        respond("/v1/en/word/hassu/forms?lang=fi", HASSU_FORMS);
        respond("/v1/en/word/hassu/definitions?lang=fi", HASSU_DEFINITIONS);
        notFound("/v1/en/word/hassu?lang=fi"); // its forms are reused for the grammar

        List<DictionaryEntryDTO> result = service.lookup("fi", "hassulta", "u1");

        assertThat(result).containsExactly(entry("hassulta", "hassu", "adj",
                List.of("ablative singular"), "funny, silly"));
        server.verify();
    }

    @Test
    void wordTypedInLowerCaseMatchesACapitalizedForm() {
        server.expect(requestTo(BASE + "/v1/en/word/helsingist%C3%A4?lang=fi")).andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "helsingistä")).thenReturn(List.of("Helsinki"));
        respond("/v1/en/word/Helsinki/forms?lang=fi", """
                {"forms":[{"pos":"name","forms":[
                {"form":"Helsingistä","tags":["elative","singular"],"source":"declension"}]}]}
                """);
        respond("/v1/en/word/Helsinki/definitions?lang=fi", """
                {"definitions":[{"pos":"name","senses":[{"glosses":["Helsinki (the capital city of Finland)"]}]}]}
                """);
        notFound("/v1/en/word/Helsinki?lang=fi");

        assertThat(service.lookup("fi", "helsingistä", "u1")).containsExactly(entry("helsingistä",
                "Helsinki", "name", List.of("elative singular"), "Helsinki (the capital city of Finland)"));
    }

    @Test
    void otherCaseVariantsDoNotMatch() {
        server.expect(requestTo(BASE + "/v1/en/word/HASSULTA?lang=fi")).andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "HASSULTA")).thenReturn(List.of("hassu"));
        respond("/v1/en/word/hassu/forms?lang=fi", HASSU_FORMS);

        assertThat(service.lookup("fi", "HASSULTA", "u1")).isEmpty();
        server.verify(); // no definitions requested
    }

    @Test
    void guessesWithoutTheWordInTheirFormsAreDropped() {
        server.expect(requestTo(BASE + "/v1/en/word/hassulta?lang=fi")).andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "hassulta")).thenReturn(List.of("hauska", "xyzzy"));
        respond("/v1/en/word/hauska/forms?lang=fi", """
                {"forms":[{"pos":"adj","forms":[
                {"form":"hauskalta","tags":["ablative","singular"],"source":"declension"}]}]}
                """);
        server.expect(requestTo(BASE + "/v1/en/word/xyzzy/forms?lang=fi")).andRespond(withResourceNotFound());

        assertThat(service.lookup("fi", "hassulta", "u1")).isEmpty();
        server.verify(); // no definitions requested
    }

    @Test
    void noGuessesGiveEmptyList() {
        server.expect(requestTo(BASE + "/v1/en/word/xyzzy?lang=fi")).andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "xyzzy")).thenReturn(List.of());

        assertThat(service.lookup("fi", "xyzzy", "u1")).isEmpty();
        server.verify();
    }

    @Test
    void lemmaIsNotGuessedForAWordWithEntry() {
        respond("/v1/en/word/taloon?lang=fi", TALOON);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        noGrammar("talo", true);

        assertThat(service.lookup("fi", "taloon", "u1")).isNotEmpty();
        verify(lemmaGuesser, never()).guess(any(), any(), any());
    }

    @Test
    void formsKeepOnlyTableCellsWithoutDuplicates() {
        respond("/v1/en/word/talo/forms?lang=fi", """
                {"word":"talo","forms":[{"pos":"noun","lang_code":"fi","forms":[
                {"form":"no-table-tags","source":"declension","tags":["table-tags"]},
                {"form":"fi-decl-valo","source":"declension","tags":["inflection-template"]},
                {"form":"1/valo","source":"declension","tags":["class"]},
                {"form":"talo","tags":["nominative","singular"],"source":"declension"},
                {"form":"taloon","tags":["illative","singular"],"source":"declension"},
                {"form":"-","tags":["instructive","singular"],"source":"declension"},
                {"form":"taloon","tags":["illative","singular"],"source":"declension"},
                {"form":"talous","tags":["related"]}]}]}
                """);

        List<WordFormsDTO> result = service.forms("fi", "talo");

        assertThat(result).containsExactly(new WordFormsDTO("talo", "noun", List.of(
                new WordFormDTO("talo", List.of("nominative", "singular")),
                new WordFormDTO("taloon", List.of("illative", "singular"))), null));
        server.verify();
    }

    @Test
    void formsOfAVerbComeFromTheConjugation() {
        respond("/v1/en/word/menn%C3%A4/forms?lang=fi", """
                {"forms":[{"pos":"verb","forms":[
                {"form":"en mene","tags":["first-person","indicative","negative","present","singular"],
                "source":"conjugation"},
                {"form":"1st sing. present indicative","tags":["error-unrecognized-form"],"source":"conjugation"},
                {"form":"männä","tags":["alternative"]}]}]}
                """);

        assertThat(service.forms("fi", "mennä")).containsExactly(new WordFormsDTO("mennä", "verb", List.of(
                new WordFormDTO("en mene", List.of("first-person", "indicative", "negative", "present", "singular"))),
                null)); // neither a class entry, nor a stem or participle
    }

    @Test
    void finnishVerbGetsGroupStemAndPastParticiple() {
        respond("/v1/en/word/sy%C3%B6d%C3%A4/forms?lang=fi", """
                {"forms":[{"pos":"verb","forms":[
                {"form":"64/juoda","tags":["class"],"source":"conjugation"},
                {"form":"no gradation","tags":["class"],"source":"conjugation"},
                {"form":"syön","tags":["first-person","indicative","present","singular"],"source":"conjugation"},
                {"form":"en syö","tags":["first-person","indicative","negative","present","singular"],
                "source":"conjugation"},
                {"form":"syöty","tags":["infinitive-i-long","past"],"source":"conjugation"},
                {"form":"syönyt","tags":["infinitive-i-long","past"],"source":"conjugation"}]}]}
                """);

        assertThat(service.forms("fi", "syödä")).singleElement().satisfies(table -> {
            assertThat(table.verb()).isEqualTo(new VerbInfoDTO(64, 2, "syö", "syönyt"));
            assertThat(table.forms()).extracting(WordFormDTO::form)
                    .containsExactly("syön", "en syö", "syöty", "syönyt"); // the class entries stay out
        });
    }

    @Test
    void finnishVerbWithoutClassEntryHasNoGroup() {
        respond("/v1/en/word/haluta/forms?lang=fi", """
                {"forms":[{"pos":"verb","forms":[
                {"form":"haluan","tags":["first-person","indicative","present","singular"],"source":"conjugation"},
                {"form":"halunnut","tags":["infinitive-i-long","past"],"source":"conjugation"},
                {"form":"haluttu","tags":["infinitive-i-long","past"],"source":"conjugation"}]}]}
                """);

        assertThat(service.forms("fi", "haluta")).singleElement()
                .satisfies(table -> assertThat(table.verb()).isEqualTo(new VerbInfoDTO(null, null, "halua", "halunnut")));
    }

    @Test
    void verbInfoIsOnlyForFinnishVerbs() {
        respond("/v1/en/word/talo/forms?lang=fi", """
                {"forms":[{"pos":"noun","forms":[
                {"form":"1/valo","source":"declension","tags":["class"]},
                {"form":"talon","tags":["genitive","singular"],"source":"declension"}]}]}
                """);
        respond("/v1/en/word/sy%C3%B6d%C3%A4/forms?lang=et", """
                {"forms":[{"pos":"verb","forms":[
                {"form":"64/juoda","tags":["class"],"source":"conjugation"},
                {"form":"syön","tags":["first-person","indicative","present","singular"],"source":"conjugation"}]}]}
                """);

        assertThat(service.forms("fi", "talo")).singleElement().satisfies(table -> assertThat(table.verb()).isNull());
        assertThat(service.forms("et", "syödä")).singleElement().satisfies(table -> assertThat(table.verb()).isNull());
    }

    @Test
    void wordWithoutInflectionTableHasNoForms() {
        respond("/v1/en/word/ja/forms?lang=fi", """
                {"forms":[{"pos":"conj","forms":[{"form":"ja-","tags":["related"]}]}]}
                """);
        server.expect(requestTo(BASE + "/v1/en/word/xyzzy/forms?lang=fi")).andRespond(withResourceNotFound());

        assertThat(service.forms("fi", "ja")).isEmpty();
        assertThat(service.forms("fi", "xyzzy")).isEmpty();
    }

    @Test
    void dotSegmentsAreUnknownWordsWithoutUpstreamRequest() {
        assertThat(service.lookup("fi", "..", null)).isEmpty();
        assertThat(service.forms("fi", "..")).isEmpty();
        assertThat(service.forms("fi", ".")).isEmpty();
        server.verify(); // no request expected
    }

    @Test
    void formsUpstreamErrorIsBadGateway() {
        server.expect(requestTo(BASE + "/v1/en/word/talo/forms?lang=fi")).andRespond(withServerError());

        assertThatThrownBy(() -> service.forms("fi", "talo"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    void upstreamErrorIsBadGateway() {
        server.expect(requestTo(BASE + "/v1/en/word/talo?lang=fi")).andRespond(withServerError());

        assertThatThrownBy(() -> service.lookup("fi", "talo", null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    // trimmed real responses of api.wiktapi.dev
    static final String TALO = """
            {"word":"talo","entries":[{"senses":[{"glosses":["house (building meant to serve as a human abode)"]}],
            "sounds":[{"rhymes":"-ɑlo"},{"ipa":"/ˈtɑlo/"},{"ipa":"[ˈt̪ɑ̝lo̞]"}]}]}
            """;
    static final String TALO_FORMS = """
            {"forms":[{"pos":"noun","forms":[
            {"form":"no gradation","source":"declension","tags":["class"]},
            {"form":"1/valo","source":"declension","tags":["class"]},
            {"form":"talo","tags":["nominative","singular"],"source":"declension"},
            {"form":"talon","tags":["accusative","genitive","singular"],"source":"declension"},
            {"form":"talon","tags":["genitive","singular"],"source":"declension"},
            {"form":"taloa","tags":["partitive","singular"],"source":"declension"},
            {"form":"taloja","tags":["partitive","plural"],"source":"declension"},
            {"form":"taloasi","tags":["partitive","second-person","singular","singular-possessive"],
            "source":"declension"}]}]}
            """;

    @Test
    void nounGetsIpaAndKeyCasesWithItsKotusType() {
        respond("/v1/en/word/talo?lang=fi", TALO);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        respond("/v1/en/word/talo/forms?lang=fi", TALO_FORMS);

        assertThat(service.lookup("fi", "talo", null)).singleElement().satisfies(entry -> {
            assertThat(entry.ipa()).isEqualTo("/ˈtɑlo/");
            assertThat(entry.grammar())
                    .isEqualTo(new GrammarDTO(1, null, null, null, "talon", "taloa", "taloja"));
        });
        server.verify();
    }

    @Test
    void formGetsTheIpaOfItsLemmaNotItsOwn() {
        respond("/v1/en/word/taloon?lang=fi", """
                {"entries":[{"senses":[{"glosses":["illative singular of talo"],
                "tags":["form-of","illative","singular"],"form_of":[{"word":"talo"}]}],
                "sounds":[{"ipa":"/ˈtɑloːn/"}]}]}
                """);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        respond("/v1/en/word/talo?lang=fi", TALO);
        respond("/v1/en/word/talo/forms?lang=fi", TALO_FORMS);

        assertThat(service.lookup("fi", "taloon", null)).singleElement()
                .satisfies(entry -> assertThat(entry.ipa()).isEqualTo("/ˈtɑlo/"));
        server.verify();
    }

    @Test
    void verbGetsGroupStemAndPastParticipleWithItsKotusType() {
        respond("/v1/en/word/tulla?lang=fi", """
                {"entries":[{"senses":[{"glosses":["to come"],"tags":["intransitive"]}],
                "sounds":[{"ipa":"/ˈtulːɑˣ/"}]}]}
                """);
        respond("/v1/en/word/tulla/definitions?lang=fi", """
                {"definitions":[{"pos":"verb","senses":[{"glosses":["to come"],"tags":["intransitive"]}]}]}
                """);
        respond("/v1/en/word/tulla/forms?lang=fi", """
                {"forms":[{"pos":"verb","forms":[
                {"form":"67/tulla","tags":["class"],"source":"conjugation"},
                {"form":"tulen","tags":["first-person","indicative","present","singular"],"source":"conjugation"},
                {"form":"tultu","tags":["infinitive-i-long","past"],"source":"conjugation"},
                {"form":"tullut","tags":["infinitive-i-long","past"],"source":"conjugation"}]}]}
                """);

        assertThat(service.lookup("fi", "tulla", null)).singleElement().satisfies(entry -> {
            assertThat(entry.grammar()).isEqualTo(new GrammarDTO(67, 3, "tule", "tullut", null, null, null));
            assertThat(entry.glosses()).containsExactly(new SenseDTO("to come", null, List.of("intransitive")));
        });
    }

    @Test
    void grammarIsPerPartOfSpeech() {
        respond("/v1/en/word/kuusi?lang=fi", """
                {"entries":[{"senses":[{"glosses":["six"]}]},{"senses":[{"glosses":["spruce"]}]}]}
                """);
        respond("/v1/en/word/kuusi/definitions?lang=fi", """
                {"definitions":[{"pos":"num","senses":[{"glosses":["six"],"tags":[]}]},
                {"pos":"noun","senses":[{"glosses":["spruce"],"tags":[]}]}]}
                """);
        respond("/v1/en/word/kuusi/forms?lang=fi", """
                {"forms":[{"pos":"noun","forms":[
                {"form":"24/uni","source":"declension","tags":["class"]},
                {"form":"kuusen","tags":["genitive","singular"],"source":"declension"}]}]}
                """);

        List<DictionaryEntryDTO> result = service.lookup("fi", "kuusi", null);

        assertThat(result).extracting(DictionaryEntryDTO::pos, DictionaryEntryDTO::grammar).containsExactly(
                tuple("num", null),
                tuple("noun", new GrammarDTO(24, null, null, null, "kuusen", null, null)));
    }

    @Test
    void sensesGetTheirNoteAndOnlyUsageLabels() {
        respond("/v1/en/word/tulla?lang=fi", """
                {"entries":[{"senses":[{"glosses":["to become"]}]}]}
                """);
        respond("/v1/en/word/tulla/definitions?lang=fi", """
                {"definitions":[{"pos":"verb","senses":[
                {"glosses":["to become, get [with elative] (change state)"],
                "tags":["colloquial","impersonal","in-compounds","with-elative"]},
                {"glosses":["to come"],"tags":["intransitive"]}]}]}
                """);
        noGrammar("tulla", false);

        assertThat(service.lookup("fi", "tulla", null)).singleElement()
                .satisfies(entry -> assertThat(entry.glosses()).containsExactly(
                        new SenseDTO("to become, get", "with elative; change state", List.of("colloquial", "impersonal")),
                        new SenseDTO("to come", null, List.of("intransitive"))));
    }

    @Test
    void failingFormsGiveNoGrammarAndAFailingLemmaPageNoIpa() {
        respond("/v1/en/word/taloon?lang=fi", TALOON);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        server.expect(requestTo(BASE + "/v1/en/word/talo?lang=fi")).andRespond(withServerError());
        server.expect(requestTo(BASE + "/v1/en/word/talo/forms?lang=fi")).andRespond(withServerError());

        assertThat(service.lookup("fi", "taloon", null)).singleElement().satisfies(entry -> {
            assertThat(entry.lemma()).isEqualTo("talo");
            assertThat(entry.ipa()).isNull();
            assertThat(entry.grammar()).isNull();
        });
        server.verify();
    }

    @Test
    void otherLanguagesGetNoGrammarAndNoFormsRequest() {
        respond("/v1/en/word/maja?lang=et", """
                {"entries":[{"senses":[{"glosses":["house"]}],"sounds":[{"ipa":"/ˈmɑjɑ/"}]}]}
                """);
        respond("/v1/en/word/maja/definitions?lang=et", """
                {"definitions":[{"pos":"noun","senses":[{"glosses":["house"],"tags":[]}]}]}
                """);

        assertThat(service.lookup("et", "maja", null)).singleElement().satisfies(entry -> {
            assertThat(entry.ipa()).isEqualTo("/ˈmɑjɑ/");
            assertThat(entry.grammar()).isNull();
        });
        server.verify();
    }

    @Test
    void sensesWithoutGlossOrWithNullTagsDoNotBreakTheLookup() {
        respond("/v1/en/word/talo?lang=fi", """
                {"entries":[{"senses":[{"glosses":["house"]}]}]}
                """);
        respond("/v1/en/word/talo/definitions?lang=fi", """
                {"definitions":[{"pos":"noun","senses":[
                {"glosses":[null],"tags":["rare"]},
                {"glosses":["house"],"tags":[null,"informal"]}]}]}
                """);
        noGrammar("talo", false);

        assertThat(service.lookup("fi", "talo", null)).singleElement().satisfies(entry -> assertThat(entry.glosses())
                .containsExactly(new SenseDTO("house", null, List.of("informal"))));
    }

    @Test
    void etymologiesWithTheSamePartOfSpeechShareOneEntry() {
        respond("/v1/en/word/kuusi?lang=fi", """
                {"entries":[{"senses":[{"glosses":["spruce"]}]}]}
                """);
        respond("/v1/en/word/kuusi/definitions?lang=fi", """
                {"definitions":[{"pos":"noun","senses":[{"glosses":["spruce"]}]},
                {"pos":"num","senses":[{"glosses":["six"]}]},
                {"pos":"noun","senses":[{"glosses":["spruce"]},{"glosses":["six (the digit)"]}]}]}
                """);
        noGrammar("kuusi", false);

        assertThat(service.lookup("fi", "kuusi", null))
                .extracting(DictionaryEntryDTO::pos, entry -> entry.glosses().stream().map(SenseDTO::text).toList())
                .containsExactly(tuple("noun", List.of("spruce", "six")), tuple("num", List.of("six")));
    }

    @Test
    void kotusTypeOutsideOneToNinetyNineIsUnknown() {
        respond("/v1/en/word/talo?lang=fi", TALO);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);
        respond("/v1/en/word/talo/forms?lang=fi", TALO_FORMS.replace("1/valo", "0/valo"));

        assertThat(service.lookup("fi", "talo", null)).singleElement()
                .satisfies(entry -> assertThat(entry.grammar().kotusType()).isNull());
    }

    @Test
    void aWordIsResolvedToAtMostThreeLemmas() {
        respond("/v1/en/word/x?lang=fi", """
                {"entries":[{"senses":[
                {"glosses":["form of a"],"tags":["form-of"],"form_of":[{"word":"a"}]},
                {"glosses":["form of b"],"tags":["form-of"],"form_of":[{"word":"b"}]},
                {"glosses":["form of c"],"tags":["form-of"],"form_of":[{"word":"c"}]},
                {"glosses":["form of d"],"tags":["form-of"],"form_of":[{"word":"d"}]}]}]}
                """);
        for (String lemma : List.of("a", "b", "c")) {
            respond("/v1/en/word/" + lemma + "/definitions?lang=fi", """
                    {"definitions":[{"pos":"noun","senses":[{"glosses":["meaning"]}]}]}
                    """);
            noGrammar(lemma, true);
        }

        assertThat(service.lookup("fi", "x", null)).extracting(DictionaryEntryDTO::lemma).containsExactly("a", "b", "c");
        server.verify(); // nothing is asked about d
    }

    // trimmed real response of api.wiktapi.dev
    static final String HOUSE_TRANSLATIONS = """
            {"word":"house","edition":"en","translations":[{"pos":"noun","lang_code":"en","translations":[
            {"lang":"Estonian","code":"et","lang_code":"et","sense":"human abode","word":"maja"},
            {"lang":"Finnish","code":"fi","lang_code":"fi","sense":"human abode","word":"talo"},
            {"lang":"Finnish","code":"fi","lang_code":"fi","sense":"home for animal","english":"dog","word":"koppi"},
            {"lang":"Finnish","code":"fi","lang_code":"fi","sense":"home for animal","word":"navetta"},
            {"lang":"Finnish","code":"fi","lang_code":"fi","sense":"human abode","word":"talo"},
            {"lang":"Swedish","code":"sv","lang_code":"sv","sense":"home for animal","word":"bur"}]},
            {"pos":"verb","lang_code":"en","translations":[
            {"lang":"Finnish","code":"fi","lang_code":"fi","sense":"human abode","word":"majoittaa"},
            {"lang":"Finnish","lang_code":"fi","sense":"to keep within a structure","word":"säilyttää"}]}]}
            """;

    @Test
    void translationsKeepOnlyTheTargetLanguageGroupedByPosAndSense() {
        respond("/v1/en/word/house/translations?lang=en", HOUSE_TRANSLATIONS);

        assertThat(service.translations("en", "fi", "house")).containsExactly(
                new TranslationGroupDTO("noun", "human abode", List.of("talo")), // the duplicate is dropped
                new TranslationGroupDTO("noun", "home for animal", List.of("koppi", "navetta")),
                new TranslationGroupDTO("verb", "human abode", List.of("majoittaa")),
                new TranslationGroupDTO("verb", "to keep within a structure", List.of("säilyttää")));
    }

    @Test
    void translationsDropBlankWordsAndKeepGroupsWithoutSense() {
        respond("/v1/en/word/so/translations?lang=en", """
                {"translations":[{"pos":"adv","translations":[
                {"code":"fi","sense":"","word":"niin"},
                {"code":"fi","word":" "},
                {"code":"fi","sense":"very","word":null}]}]}
                """);

        assertThat(service.translations("en", "fi", "so"))
                .containsExactly(new TranslationGroupDTO("adv", null, List.of("niin")));
    }

    @Test
    void translationsDropOverlongWordsAndPosAndCutOverlongSenses() {
        String longSense = "s".repeat(300);
        respond("/v1/en/word/long/translations?lang=en", """
                {"translations":[
                {"pos":"%s","translations":[{"code":"fi","sense":"x","word":"pitkä"}]},
                {"pos":"adj","translations":[
                {"code":"fi","sense":"%s","word":"pitkä"},
                {"code":"fi","sense":"%s","word":"%s"}]}]}
                """.formatted("p".repeat(21), longSense, longSense, "w".repeat(101)));

        assertThat(service.translations("en", "fi", "long"))
                .containsExactly(new TranslationGroupDTO("adj", "s".repeat(255), List.of("pitkä")));
    }

    @Test
    void translationsOfAnUnknownWordAreEmpty() {
        notFound("/v1/en/word/xyzzy/translations?lang=en");
        respond("/v1/en/word/apple/translations?lang=en", """
                {"translations":[{"pos":"noun","translations":[{"code":"sv","sense":"fruit","word":"äpple"}]}]}
                """);

        assertThat(service.translations("en", "fi", "xyzzy")).isEmpty();
        assertThat(service.translations("en", "fi", "apple")).isEmpty(); // no Finnish translation
        assertThat(service.translations("en", "fi", "..")).isEmpty(); // no upstream request
        server.verify();
    }

    @Test
    void translationsUpstreamErrorIsBadGateway() {
        server.expect(requestTo(BASE + "/v1/en/word/house/translations?lang=en")).andRespond(withServerError());

        assertThatThrownBy(() -> service.translations("en", "fi", "house"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_GATEWAY));
    }

    @Test
    void translationsAreCappedAtThirtyGroupsOfTenWords() {
        StringBuilder items = new StringBuilder();
        for (int sense = 0; sense < 35; sense++) {
            for (int word = 0; word < 12; word++) {
                items.append(items.isEmpty() ? "" : ",")
                        .append("{\"code\":\"fi\",\"sense\":\"s").append(sense).append("\",\"word\":\"w")
                        .append(word).append("\"}");
            }
        }
        respond("/v1/en/word/set/translations?lang=en",
                "{\"translations\":[{\"pos\":\"noun\",\"translations\":[" + items + "]}]}");

        List<TranslationGroupDTO> groups = service.translations("en", "fi", "set");

        assertThat(groups).hasSize(30);
        assertThat(groups.getLast().sense()).isEqualTo("s29");
        assertThat(groups).allSatisfy(group -> assertThat(group.words())
                .containsExactly("w0", "w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9"));
    }
}

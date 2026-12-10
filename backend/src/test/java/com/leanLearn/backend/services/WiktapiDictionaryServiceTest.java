package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.DictionaryEntryDTO;
import com.leanLearn.backend.model.VerbInfoDTO;
import com.leanLearn.backend.model.WordFormDTO;
import com.leanLearn.backend.model.WordFormsDTO;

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
        server = MockRestServiceServer.bindTo(builder).build();
        service = new WiktapiDictionaryService(builder.build(), "en", lemmaGuesser);
    }

    private void respond(String path, String json) {
        server.expect(requestTo(BASE + path)).andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
    }

    @Test
    void resolvesInflectedFormToLemma() {
        respond("/v1/en/word/taloon?lang=fi", TALOON);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);

        List<DictionaryEntryDTO> result = service.lookup("fi", "taloon", null);

        assertThat(result).containsExactly(new DictionaryEntryDTO("taloon", "talo", "noun",
                List.of("illative singular"), List.of("house (building meant to serve as a human abode)", "building")));
        server.verify();
    }

    @Test
    void lemmaIsReturnedWithoutForms() {
        respond("/v1/en/word/talo?lang=fi", """
                {"word":"talo","entries":[{"senses":[{"glosses":["house"]}]}]}
                """);
        respond("/v1/en/word/talo/definitions?lang=fi", TALO_DEFINITIONS);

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

        List<DictionaryEntryDTO> result = service.lookup("fi", "menevät", null);

        assertThat(result).containsExactly(new DictionaryEntryDTO("menevät", "mennä", "verb",
                List.of("third-person plural present indicative"), List.of("to go")));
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

        List<DictionaryEntryDTO> result = service.lookup("fi", "etsin", null);

        assertThat(result).containsExactly(
                new DictionaryEntryDTO("etsin", "etsin", "noun", List.of(), List.of("viewfinder")),
                new DictionaryEntryDTO("etsin", "etsiä", "verb",
                        List.of("first-person singular present/past indicative"),
                        List.of("to look for, seek, search (for)")));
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

        assertThat(service.lookup("fi", "puulaji", null)).containsExactly(
                new DictionaryEntryDTO("puulaji", "puulaji", "noun", List.of(), List.of("kind of tree")));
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

        List<DictionaryEntryDTO> result = service.lookup("fi", "kuusi", null);

        assertThat(result).containsExactly(new DictionaryEntryDTO("kuusi", "kuu", "noun",
                List.of("possessive second-person singular"), List.of("moon")));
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

        List<DictionaryEntryDTO> result = service.lookup("fi", "hassulta", "u1");

        assertThat(result).containsExactly(new DictionaryEntryDTO("hassulta", "hassu", "adj",
                List.of("ablative singular"), List.of("funny, silly")));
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

        assertThat(service.lookup("fi", "helsingistä", "u1")).containsExactly(new DictionaryEntryDTO("helsingistä",
                "Helsinki", "name", List.of("elative singular"), List.of("Helsinki (the capital city of Finland)")));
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
}

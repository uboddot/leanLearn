package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.ExpectedCount.times;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.config.CacheConfig;

@SpringJUnitConfig
class WiktapiDictionaryServiceCacheTest {

    @Configuration
    @Import(CacheConfig.class)
    static class Config {

        @Bean
        RestClient.Builder builder() {
            return RestClient.builder().baseUrl(WiktapiDictionaryServiceTest.BASE);
        }

        @Bean
        MockRestServiceServer server(RestClient.Builder builder) {
            return MockRestServiceServer.bindTo(builder).build();
        }

        @Bean
        LemmaGuesser lemmaGuesser() {
            return mock(LemmaGuesser.class);
        }

        @Bean
        DictionaryService dictionaryService(RestClient.Builder builder, MockRestServiceServer server,
                                            LemmaGuesser lemmaGuesser) {
            return new WiktapiDictionaryService(builder.build(), "en", lemmaGuesser);
        }
    }

    @Autowired
    private DictionaryService dictionaryService;

    @Autowired
    private MockRestServiceServer server;

    @Autowired
    private LemmaGuesser lemmaGuesser;

    @Autowired
    private CacheManager cacheManager;

    @AfterEach
    void reset() {
        server.reset();
        Mockito.reset(lemmaGuesser);
        cacheManager.getCacheNames().forEach(name -> cacheManager.getCache(name).clear());
    }

    @Test
    void guessedEntriesAreSharedBetweenUsers() {
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassulta?lang=fi"))
                .andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "hassulta")).thenReturn(List.of("hassu"));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassu/forms?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.HASSU_FORMS, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassu/definitions?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.HASSU_DEFINITIONS, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassu?lang=fi"))
                .andRespond(withResourceNotFound()); // the IPA of the lemma; its forms are reused for the grammar

        var first = dictionaryService.lookup("fi", "hassulta", "u1");
        var second = dictionaryService.lookup("fi", "hassulta", "u2");

        assertThat(second).isEqualTo(first).isNotEmpty();
        verify(lemmaGuesser, never()).guess(eq("u2"), any(), any()); // u2's daily limit is not used
        server.verify();
    }

    @Test
    void guessedEntriesAreNotServedToLookupsWithoutGuessing() {
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassulta?lang=fi"))
                .andRespond(withResourceNotFound());
        when(lemmaGuesser.guess("u1", "fi", "hassulta")).thenReturn(List.of("hassu"));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassu/forms?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.HASSU_FORMS, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassu/definitions?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.HASSU_DEFINITIONS, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/hassu?lang=fi"))
                .andRespond(withResourceNotFound()); // the IPA of the lemma; its forms are reused for the grammar

        assertThat(dictionaryService.lookup("fi", "hassulta", "u1")).isNotEmpty();
        assertThat(dictionaryService.lookup("fi", "hassulta", null)).isEmpty();
        server.verify();
    }

    @Test
    void secondLookupIsServedFromCache() {
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/taloon?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.TALOON, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/talo/definitions?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.TALO_DEFINITIONS, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/talo?lang=fi"))
                .andRespond(withResourceNotFound());
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/talo/forms?lang=fi"))
                .andRespond(withResourceNotFound());

        var first = dictionaryService.lookup("fi", "taloon", null);
        var second = dictionaryService.lookup("fi", "taloon", null);

        assertThat(second).isEqualTo(first).isNotEmpty();
        server.verify();
    }

    @Test
    void formsAreCachedApartFromLookups() {
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/talo/forms?lang=fi"))
                .andRespond(withSuccess("""
                        {"forms":[{"pos":"noun","forms":[
                        {"form":"talo","tags":["nominative","singular"],"source":"declension"}]}]}
                        """, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/talo?lang=fi"))
                .andRespond(withSuccess("{\"entries\":[]}", MediaType.APPLICATION_JSON));

        var first = dictionaryService.forms("fi", "talo");
        var second = dictionaryService.forms("fi", "talo");
        var lookup = dictionaryService.lookup("fi", "talo", null);

        assertThat(second).isEqualTo(first).isNotEmpty();
        assertThat(lookup).isEmpty();
        server.verify();
    }

    @Test
    void emptyResultsAreNotCached() {
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/xyzzy?lang=fi"))
                .andRespond(withSuccess("{\"entries\":[]}", MediaType.APPLICATION_JSON));
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/xyzzy/forms?lang=fi"))
                .andRespond(withSuccess("{\"forms\":[]}", MediaType.APPLICATION_JSON));

        dictionaryService.lookup("fi", "xyzzy", null);
        dictionaryService.lookup("fi", "xyzzy", null);
        dictionaryService.forms("fi", "xyzzy");
        dictionaryService.forms("fi", "xyzzy");

        server.verify();
    }

    @Test
    void translationsAreCachedPerTargetLanguage() {
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/house/translations?lang=en"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.HOUSE_TRANSLATIONS, MediaType.APPLICATION_JSON));

        var first = dictionaryService.translations("en", "fi", "house");
        var second = dictionaryService.translations("en", "fi", "house");
        var swedish = dictionaryService.translations("en", "sv", "house");

        assertThat(second).isEqualTo(first).isNotEmpty();
        assertThat(swedish).isNotEqualTo(first).isNotEmpty();
        server.verify();
    }

    @Test
    void emptyTranslationsAreNotCached() {
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/xyzzy/translations?lang=en"))
                .andRespond(withResourceNotFound());

        dictionaryService.translations("en", "fi", "xyzzy");
        dictionaryService.translations("en", "fi", "xyzzy");

        server.verify();
    }

    @Test
    void upstreamErrorsAreNotCached() {
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/vika?lang=fi"))
                .andRespond(withServerError());

        assertThatThrownBy(() -> dictionaryService.lookup("fi", "vika", null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> dictionaryService.lookup("fi", "vika", null)).isInstanceOf(ResponseStatusException.class);
        server.verify();
    }
}

package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.ExpectedCount.times;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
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
        DictionaryService dictionaryService(RestClient.Builder builder, MockRestServiceServer server) {
            return new WiktapiDictionaryService(builder.build(), "en", mock(LemmaGuesser.class));
        }
    }

    @Autowired
    private DictionaryService dictionaryService;

    @Autowired
    private MockRestServiceServer server;

    @AfterEach
    void reset() {
        server.reset();
    }

    @Test
    void secondLookupIsServedFromCache() {
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/taloon?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.TALOON, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/talo/definitions?lang=fi"))
                .andRespond(withSuccess(WiktapiDictionaryServiceTest.TALO_DEFINITIONS, MediaType.APPLICATION_JSON));

        var first = dictionaryService.lookup("fi", "taloon", false);
        var second = dictionaryService.lookup("fi", "taloon", false);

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
        var lookup = dictionaryService.lookup("fi", "talo", false);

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

        dictionaryService.lookup("fi", "xyzzy", false);
        dictionaryService.lookup("fi", "xyzzy", false);
        dictionaryService.forms("fi", "xyzzy");
        dictionaryService.forms("fi", "xyzzy");

        server.verify();
    }

    @Test
    void upstreamErrorsAreNotCached() {
        server.expect(times(2), requestTo(WiktapiDictionaryServiceTest.BASE + "/v1/en/word/vika?lang=fi"))
                .andRespond(withServerError());

        assertThatThrownBy(() -> dictionaryService.lookup("fi", "vika", false)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> dictionaryService.lookup("fi", "vika", false)).isInstanceOf(ResponseStatusException.class);
        server.verify();
    }
}

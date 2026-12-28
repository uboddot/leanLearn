package com.leanLearn.backend.config;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** HTTP client for wiktapi.dev, a REST API over Wiktionary data. */
@Configuration
public class WiktapiConfig {

    @Bean
    public RestClient wiktapiRestClient(@Value("${app.dictionary.wiktapi.base-url}") String baseUrl,
                                        @Value("${app.dictionary.wiktapi.timeout}") Duration timeout) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(timeout);
        requestFactory.setReadTimeout(timeout);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .defaultHeader("User-Agent", "leanLearn")
                .build();
    }
}

package com.leanLearn.backend.config;

import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** In-memory caches. Entries live until the backend restarts. */
@Configuration
@EnableCaching
public class CacheConfig {

    public static final String DICTIONARY = "dictionary";
    public static final String FORMS = "forms";
    public static final String TRANSLATIONS = "translations";

    @Bean
    public CacheManager cacheManager() {
        return new ConcurrentMapCacheManager(DICTIONARY, FORMS, TRANSLATIONS);
    }
}

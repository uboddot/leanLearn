package com.leanLearn.backend.model.dto;

/** How many of a user's words, or phrases, have a tag; built by the repositories' queries. */
public record TagCount(String tag, long count) {
}

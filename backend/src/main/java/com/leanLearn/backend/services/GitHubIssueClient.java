package com.leanLearn.backend.services;

import java.util.List;

import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** Creates issues in the GitHub repository {@code app.github.repo} with the token {@code app.github.token}. */
@Service
public class GitHubIssueClient {

    private static final Logger LOG = LoggerFactory.getLogger(GitHubIssueClient.class);

    private final RestClient restClient;
    private final String repo;
    private final String token;

    public GitHubIssueClient(RestClient gitHubRestClient, @Value("${app.github.repo}") String repo,
            @Value("${app.github.token:}") String token) {
        this.restClient = gitHubRestClient;
        this.repo = repo;
        this.token = token;
    }

    /** The page of an issue. */
    public String issueUrl(int number) {
        return "https://github.com/" + repo + "/issues/" + number;
    }

    /**
     * Creates an issue. Fails with 503 if there is no token, and with 502 if GitHub does not create it.
     *
     * @param label label of the issue, or null for none
     * @return the number of the new issue
     */
    public int create(String title, String body, @Nullable String label) {
        if (token.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "No GitHub token is configured");
        }
        CreatedIssue created;
        try {
            created = restClient.post()
                    .uri("/repos/" + repo + "/issues")
                    .headers(headers -> headers.setBearerAuth(token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new NewIssue(title, body, label == null ? List.of() : List.of(label)))
                    .retrieve()
                    .body(CreatedIssue.class);
        } catch (RestClientException e) {
            LOG.warn("Could not create a GitHub issue: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "GitHub did not create the issue", e);
        }
        if (created == null || created.number() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "GitHub did not return the issue");
        }
        return created.number();
    }

    private record NewIssue(String title, String body, List<String> labels) {
    }

    private record CreatedIssue(int number) {
    }
}

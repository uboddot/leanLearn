package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

class GitHubIssueClientTest {

    private static final String ISSUES = "https://github.test/repos/me/app/issues";

    private final RestClient.Builder builder = RestClient.builder().baseUrl("https://github.test");
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    private final GitHubIssueClient client = new GitHubIssueClient(builder.build(), "me/app", "tok");

    @Test
    void createsAnIssueWithItsLabel() {
        server.expect(requestTo(ISSUES)).andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer tok"))
                .andExpect(content().json("{\"title\":\"T\",\"body\":\"B\",\"labels\":[\"bug\"]}"))
                .andRespond(withStatus(HttpStatus.CREATED).contentType(MediaType.APPLICATION_JSON)
                        .body("{\"number\":42,\"title\":\"T\"}"));

        assertThat(client.create("T", "B", "bug")).isEqualTo(42);
        server.verify();
    }

    @Test
    void sendsNoLabelWithoutOne() {
        server.expect(requestTo(ISSUES)).andExpect(content().json("{\"labels\":[]}"))
                .andRespond(withSuccess("{\"number\":1}", MediaType.APPLICATION_JSON));

        assertThat(client.create("T", "B", null)).isEqualTo(1);
    }

    @Test
    void anErrorOfGitHubIsABadGateway() {
        server.expect(requestTo(ISSUES)).andRespond(withStatus(HttpStatus.UNAUTHORIZED));

        assertFails(() -> client.create("T", "B", null), HttpStatus.BAD_GATEWAY);
    }

    @Test
    void anAnswerWithoutNumberIsABadGateway() {
        server.expect(requestTo(ISSUES)).andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

        assertFails(() -> client.create("T", "B", null), HttpStatus.BAD_GATEWAY);
    }

    @Test
    void withoutTokenNothingIsSent() {
        GitHubIssueClient noToken = new GitHubIssueClient(builder.build(), "me/app", "");

        assertFails(() -> noToken.create("T", "B", null), HttpStatus.SERVICE_UNAVAILABLE);
        server.verify();
    }

    @Test
    void knowsThePageOfAnIssue() {
        assertThat(client.issueUrl(7)).isEqualTo("https://github.com/me/app/issues/7");
    }

    private static void assertFails(ThrowingCallable call, HttpStatus status) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(status));
    }
}

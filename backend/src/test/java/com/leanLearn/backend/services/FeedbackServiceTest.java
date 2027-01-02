package com.leanLearn.backend.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.FeedbackStatus;
import com.leanLearn.backend.model.FeedbackType;
import com.leanLearn.backend.model.dto.FeedbackDTO;
import com.leanLearn.backend.model.dto.FeedbackRequest;
import com.leanLearn.backend.model.dto.IssueRequest;
import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.model.entity.Feedback;
import com.leanLearn.backend.repository.AppUserRepository;
import com.leanLearn.backend.repository.FeedbackRepository;

class FeedbackServiceTest {

    private final FeedbackRepository repository = mock(FeedbackRepository.class);
    private final AppUserRepository userRepository = mock(AppUserRepository.class);
    private final GitHubIssueClient issueClient = mock(GitHubIssueClient.class);
    private final FeedbackService service = new FeedbackService(repository, userRepository, issueClient);

    @BeforeEach
    void setUp() {
        when(issueClient.issueUrl(anyInt())).thenAnswer(inv -> "url/" + inv.getArgument(0));
    }

    private Feedback sent(String userId, String contact) {
        service.send(userId, new FeedbackRequest(FeedbackType.BUG, " It broke. ", contact));
        ArgumentCaptor<Feedback> saved = ArgumentCaptor.forClass(Feedback.class);
        verify(repository).save(saved.capture());
        return saved.getValue();
    }

    private Feedback stored(FeedbackType type) {
        Feedback feedback = new Feedback(null, type, "It broke.", null);
        when(repository.findLockedById("f1")).thenReturn(Optional.of(feedback));
        return feedback;
    }

    @Test
    void storesTheFeedbackOfAVisitorWithContact() {
        Feedback feedback = sent(null, " me@example.com ");

        assertThat(feedback.getUserId()).isNull();
        assertThat(feedback.getMessage()).isEqualTo("It broke.");
        assertThat(feedback.getContact()).isEqualTo("me@example.com");
        assertThat(feedback.getStatus()).isEqualTo(FeedbackStatus.OPEN);
    }

    @Test
    void aBlankContactIsNone() {
        assertThat(sent(null, " ").getContact()).isNull();
    }

    @Test
    void storesTheUserInsteadOfAContact() {
        when(userRepository.existsById("u1")).thenReturn(true);

        Feedback feedback = sent("u1", "me@example.com");

        assertThat(feedback.getUserId()).isEqualTo("u1");
        assertThat(feedback.getContact()).isNull();
    }

    @Test
    void aDeletedUserCountsAsVisitor() {
        when(userRepository.existsById("gone")).thenReturn(false);

        assertThat(sent("gone", null).getUserId()).isNull();
    }

    @Test
    void listsFeedbackWithUsernames() {
        AppUser anna = new AppUser("anna", "hash");
        ReflectionTestUtils.setField(anna, "id", "u1");
        when(userRepository.findAllById(List.of("u1"))).thenReturn(List.of(anna));
        when(repository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(
                new Feedback("u1", FeedbackType.BUG, "a", null), new Feedback(null, FeedbackType.GENERAL, "b", "me")));

        assertThat(service.getAll()).extracting(FeedbackDTO::username).containsExactly("anna", null);
    }

    @Test
    void changesTheStatusBackAndForth() {
        stored(FeedbackType.BUG);

        assertThat(service.setStatus("f1", FeedbackStatus.RESOLVED).status()).isEqualTo(FeedbackStatus.RESOLVED);
        assertThat(service.setStatus("f1", FeedbackStatus.OPEN).status()).isEqualTo(FeedbackStatus.OPEN);
    }

    @Test
    void linksAndUnlinksAnIssue() {
        stored(FeedbackType.BUG);

        FeedbackDTO linked = service.linkIssue("f1", 7);
        assertThat(linked.issueNumber()).isEqualTo(7);
        assertThat(linked.issueUrl()).isEqualTo("url/7");

        FeedbackDTO unlinked = service.unlinkIssue("f1");
        assertThat(unlinked.issueNumber()).isNull();
        assertThat(unlinked.issueUrl()).isNull();
    }

    @ParameterizedTest
    @CsvSource({"BUG,bug", "FEATURE,enhancement", "ISSUE,", "GENERAL,"})
    void createsAnIssueWithTheLabelOfTheType(FeedbackType type, String label) {
        stored(type);
        when(issueClient.create("Title", "Body", label)).thenReturn(42);

        FeedbackDTO feedback = service.createIssue("f1", new IssueRequest(" Title ", "Body"));

        assertThat(feedback.issueNumber()).isEqualTo(42);
        assertThat(feedback.status()).isEqualTo(FeedbackStatus.OPEN);
    }

    @Test
    void createsNoSecondIssue() {
        stored(FeedbackType.BUG).setIssueNumber(7);

        assertThatThrownBy(() -> service.createIssue("f1", new IssueRequest("Title", "Body")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(issueClient, never()).create(any(), any(), any());
    }

    @Test
    void unknownFeedbackIsNotFound() {
        when(repository.findLockedById("nope")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete("nope")).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}

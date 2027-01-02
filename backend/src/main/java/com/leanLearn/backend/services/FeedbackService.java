package com.leanLearn.backend.services;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.FeedbackStatus;
import com.leanLearn.backend.model.FeedbackType;
import com.leanLearn.backend.model.dto.FeedbackDTO;
import com.leanLearn.backend.model.dto.FeedbackRequest;
import com.leanLearn.backend.model.dto.IssueRequest;
import com.leanLearn.backend.model.dto.SharedFeedbackDTO;
import com.leanLearn.backend.model.entity.AppUser;
import com.leanLearn.backend.model.entity.Feedback;
import com.leanLearn.backend.repository.AppUserRepository;
import com.leanLearn.backend.repository.FeedbackRepository;

/** Takes feedback from users, lets them vote for it, and lets the admin work through it. */
@Service
@Transactional
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final AppUserRepository userRepository;
    private final GitHubIssueClient issueClient;

    public FeedbackService(FeedbackRepository feedbackRepository, AppUserRepository userRepository,
            GitHubIssueClient issueClient) {
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
        this.issueClient = issueClient;
    }

    /** Saves a feedback of the user. Fails with 401 if the user no longer exists. */
    public void send(String userId, FeedbackRequest request) {
        requireUser(userId);
        feedbackRepository.save(new Feedback(userId, request.type(), request.message().strip()));
    }

    /** All feedback as the given user sees it, newest first: without who sent it. */
    @Transactional(readOnly = true)
    public List<SharedFeedbackDTO> getShared(String userId) {
        return feedbackRepository.findAllByOrderByCreatedAtDesc().stream().map(f -> toSharedDTO(f, userId)).toList();
    }

    /**
     * Gives a thumbs up of the user, or takes it back; doing either twice changes nothing. Fails with 401 if the user
     * no longer exists, and with 404 if the feedback does not.
     */
    public SharedFeedbackDTO setVote(String userId, String id, boolean voted) {
        requireUser(userId);
        Feedback feedback = find(id);
        if (voted) {
            feedback.getVoterIds().add(userId);
        } else {
            feedback.getVoterIds().remove(userId);
        }
        return toSharedDTO(feedback, userId);
    }

    /** All feedback for the admin, newest first. */
    @Transactional(readOnly = true)
    public List<FeedbackDTO> getAll() {
        List<Feedback> all = feedbackRepository.findAllByOrderByCreatedAtDesc();
        List<String> userIds = all.stream().map(Feedback::getUserId).filter(Objects::nonNull).distinct().toList();
        Map<String, String> usernames = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(AppUser::getId, AppUser::getUsername));
        return all.stream().map(f -> toDTO(f, f.getUserId() == null ? null : usernames.get(f.getUserId()))).toList();
    }

    /** Changes the status. Fails with 404 if there is no such feedback, like all methods below. */
    public FeedbackDTO setStatus(String id, FeedbackStatus status) {
        Feedback feedback = find(id);
        feedback.setStatus(status);
        return toDTO(feedback);
    }

    public void delete(String id) {
        feedbackRepository.delete(find(id));
    }

    /** Links an existing issue, in place of the one linked before. */
    public FeedbackDTO linkIssue(String id, int number) {
        Feedback feedback = find(id);
        feedback.setIssueNumber(number);
        return toDTO(feedback);
    }

    /** Removes the link; the issue itself stays. */
    public FeedbackDTO unlinkIssue(String id) {
        Feedback feedback = find(id);
        feedback.setIssueNumber(null);
        return toDTO(feedback);
    }

    /** Creates a GitHub issue and links it. Fails with 409 if an issue is linked already. */
    public FeedbackDTO createIssue(String id, IssueRequest request) {
        Feedback feedback = find(id);
        if (feedback.getIssueNumber() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An issue is linked already");
        }
        feedback.setIssueNumber(issueClient.create(request.title().strip(), request.body().strip(),
                labelOf(feedback.getType())));
        return toDTO(feedback);
    }

    /** The label in the repository that fits, or null. */
    private static @Nullable String labelOf(FeedbackType type) {
        return switch (type) {
            case BUG -> "bug";
            case FEATURE -> "enhancement";
            case ISSUE, GENERAL -> null;
        };
    }

    /** Locked, so that no change to the same feedback interleaves with creating its issue. */
    private Feedback find(String id) {
        return feedbackRepository.findLockedById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Feedback not found"));
    }

    private void requireUser(String userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }

    private SharedFeedbackDTO toSharedDTO(Feedback feedback, String userId) {
        Integer issue = feedback.getIssueNumber();
        return new SharedFeedbackDTO(feedback.getId(), feedback.getType(), feedback.getMessage(),
                userId.equals(feedback.getUserId()), feedback.getStatus(), issue,
                issue == null ? null : issueClient.issueUrl(issue), feedback.getVoterIds().size(),
                feedback.getVoterIds().contains(userId), feedback.getCreatedAt());
    }

    private FeedbackDTO toDTO(Feedback feedback) {
        String userId = feedback.getUserId();
        return toDTO(feedback, userId == null ? null
                : userRepository.findById(userId).map(AppUser::getUsername).orElse(null));
    }

    private FeedbackDTO toDTO(Feedback feedback, @Nullable String username) {
        Integer issue = feedback.getIssueNumber();
        return new FeedbackDTO(feedback.getId(), feedback.getType(), feedback.getMessage(), username,
                feedback.getStatus(), issue, issue == null ? null : issueClient.issueUrl(issue),
                feedback.getVoterIds().size(), feedback.getCreatedAt());
    }
}

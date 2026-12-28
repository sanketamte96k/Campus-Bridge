package com.campusbridge.backend.repository;

import com.campusbridge.backend.entity.InterviewFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface InterviewFeedbackRepository extends JpaRepository<InterviewFeedback, String> {

    Optional<InterviewFeedback> findByInterviewId(String interviewId);

    List<InterviewFeedback> findByInterviewIdIn(Collection<String> interviewIds);
}

package com.campusbridge.backend.repository;

import com.campusbridge.backend.entity.InterviewRescheduleRequest;
import com.campusbridge.backend.enums.RescheduleRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface InterviewRescheduleRequestRepository extends JpaRepository<InterviewRescheduleRequest, String> {

    List<InterviewRescheduleRequest> findByInterviewIdOrderByCreatedAtDesc(String interviewId);

    List<InterviewRescheduleRequest> findByInterviewIdInOrderByCreatedAtDesc(Collection<String> interviewIds);

    List<InterviewRescheduleRequest> findByInterviewIdAndStatus(String interviewId, RescheduleRequestStatus status);

    boolean existsByInterviewIdAndStatus(String interviewId, RescheduleRequestStatus status);
}

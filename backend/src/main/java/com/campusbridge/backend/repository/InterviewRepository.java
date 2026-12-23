package com.campusbridge.backend.repository;

import com.campusbridge.backend.entity.Interview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface InterviewRepository extends JpaRepository<Interview, String> {

    List<Interview> findByApplicationIdOrderByRoundNumberAsc(String applicationId);

    List<Interview> findByApplicationIdInOrderByInterviewDateAscStartTimeAsc(Collection<String> applicationIds);

    List<Interview> findByRecruiterIdOrderByInterviewDateAscStartTimeAsc(String recruiterId);
}

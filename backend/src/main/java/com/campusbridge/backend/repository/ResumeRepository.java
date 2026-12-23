package com.campusbridge.backend.repository;

import com.campusbridge.backend.entity.Resume;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ResumeRepository extends JpaRepository<Resume, String> {

    Optional<Resume> findByUserId(String userId);

    List<Resume> findByUserIdIn(Collection<String> userIds);
}

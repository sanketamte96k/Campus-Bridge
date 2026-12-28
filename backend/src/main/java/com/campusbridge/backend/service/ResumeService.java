package com.campusbridge.backend.service;

import com.campusbridge.backend.dto.ResumeDto;
import com.campusbridge.backend.entity.Application;
import com.campusbridge.backend.entity.Job;
import com.campusbridge.backend.entity.Resume;
import com.campusbridge.backend.entity.User;
import com.campusbridge.backend.enums.Role;
import com.campusbridge.backend.exception.BadRequestException;
import com.campusbridge.backend.exception.ForbiddenException;
import com.campusbridge.backend.exception.ResourceNotFoundException;
import com.campusbridge.backend.repository.ApplicationRepository;
import com.campusbridge.backend.repository.JobRepository;
import com.campusbridge.backend.repository.ResumeRepository;
import com.campusbridge.backend.repository.UserRepository;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ResumeService {

    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final ResumeStorageService storageService;

    public ResumeService(
            ResumeRepository resumeRepository,
            UserRepository userRepository,
            ApplicationRepository applicationRepository,
            JobRepository jobRepository,
            ResumeStorageService storageService
    ) {
        this.resumeRepository = resumeRepository;
        this.userRepository = userRepository;
        this.applicationRepository = applicationRepository;
        this.jobRepository = jobRepository;
        this.storageService = storageService;
    }

    @Transactional
    public ResumeDto uploadOrReplace(String studentId, MultipartFile file) {
        User user = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (user.getRole() != Role.STUDENT) {
            throw new BadRequestException("Only students can upload resumes.");
        }

        ResumeStorageService.ValidatedPdf validatedPdf = storageService.validatePdfUpload(file);
        String newStorageKey = storageService.store(validatedPdf.bytes());

        String oldStorageKey = null;
        try {
            Optional<Resume> existingOpt = resumeRepository.findByUserId(studentId);
            Resume resume;
            if (existingOpt.isPresent()) {
                resume = existingOpt.get();
                oldStorageKey = resume.getStorageKey();
            } else {
                resume = new Resume();
                resume.setUserId(studentId);
            }

            resume.setStorageKey(newStorageKey);
            resume.setOriginalFilename(validatedPdf.originalFilename());
            resume.setContentType(validatedPdf.contentType());
            resume.setFileSize((long) validatedPdf.bytes().length);
            resume.setUploadedAt(LocalDateTime.now());

            Resume saved = resumeRepository.saveAndFlush(resume);

            if (oldStorageKey != null && !oldStorageKey.equals(newStorageKey)) {
                storageService.deleteIfExists(oldStorageKey);
            }

            return toDto(saved);
        } catch (RuntimeException ex) {
            // Rollback newly written file if DB persistence fails
            storageService.deleteIfExists(newStorageKey);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public Optional<ResumeDto> getMyResume(String studentId) {
        return resumeRepository.findByUserId(studentId).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public ResumeDownload downloadMyResume(String studentId) {
        Resume resume = resumeRepository.findByUserId(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("No resume uploaded."));

        Resource resource = storageService.loadAsResource(resume.getStorageKey());
        return new ResumeDownload(toDto(resume), resource);
    }

    @Transactional
    public void deleteMyResume(String studentId) {
        Resume resume = resumeRepository.findByUserId(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("No resume uploaded."));

        String storageKey = resume.getStorageKey();
        resumeRepository.delete(resume);
        resumeRepository.flush();
        storageService.deleteIfExists(storageKey);
    }

    @Transactional(readOnly = true)
    public ResumeDownload downloadApplicantResume(String applicationId, String recruiterId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found."));

        Job job = jobRepository.findById(application.getJobId())
                .orElseThrow(() -> new ResourceNotFoundException("Associated job not found."));

        if (job.getPostedBy() == null || !job.getPostedBy().equals(recruiterId)) {
            throw new ForbiddenException("You do not have permission to access this applicant's resume.");
        }

        Resume resume = resumeRepository.findByUserId(application.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("This applicant has not uploaded a resume."));

        Resource resource = storageService.loadAsResource(resume.getStorageKey());
        return new ResumeDownload(toDto(resume), resource);
    }

    @Transactional(readOnly = true)
    public Map<String, ResumeDto> getResumesByUserIds(Collection<String> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Collections.emptyMap();
        }
        return resumeRepository.findByUserIdIn(userIds).stream()
                .collect(Collectors.toMap(Resume::getUserId, this::toDto, (a, b) -> a));
    }

    public ResumeDto toDto(Resume resume) {
        if (resume == null) {
            return null;
        }
        return new ResumeDto(
                resume.getId(),
                resume.getOriginalFilename(),
                resume.getContentType(),
                resume.getFileSize() != null ? resume.getFileSize() : 0L,
                resume.getUploadedAt() != null ? resume.getUploadedAt().format(DateTimeFormatter.ISO_DATE_TIME) : null
        );
    }

    public record ResumeDownload(ResumeDto metadata, Resource resource) {
    }
}

package com.campusbridge.backend.service;

import com.campusbridge.backend.dto.ResumeDto;
import com.campusbridge.backend.entity.Application;
import com.campusbridge.backend.entity.Job;
import com.campusbridge.backend.entity.Resume;
import com.campusbridge.backend.entity.User;
import com.campusbridge.backend.enums.ApplicationStatus;
import com.campusbridge.backend.enums.Role;
import com.campusbridge.backend.exception.ForbiddenException;
import com.campusbridge.backend.exception.ResourceNotFoundException;
import com.campusbridge.backend.repository.ApplicationRepository;
import com.campusbridge.backend.repository.JobRepository;
import com.campusbridge.backend.repository.ResumeRepository;
import com.campusbridge.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("ResumeService Unit Tests")
class ResumeServiceTest {

    @TempDir
    Path tempDir;

    private ResumeRepository resumeRepository;
    private UserRepository userRepository;
    private ApplicationRepository applicationRepository;
    private JobRepository jobRepository;
    private ResumeStorageService storageService;
    private ResumeService resumeService;

    private User studentUser;

    @BeforeEach
    void setUp() {
        resumeRepository = mock(ResumeRepository.class);
        userRepository = mock(UserRepository.class);
        applicationRepository = mock(ApplicationRepository.class);
        jobRepository = mock(JobRepository.class);
        storageService = new ResumeStorageService(tempDir.toString(), 5L * 1024L * 1024L);
        resumeService = new ResumeService(resumeRepository, userRepository, applicationRepository, jobRepository, storageService);

        studentUser = new User("student-1", "Alex Rivera", "alex@campusbridge.edu", "hash", Role.STUDENT);
    }

    @Test
    @DisplayName("Uploads PDF, replaces existing resume, and deletes previous file from disk")
    void shouldUploadAndReplaceResumeCleaningUpOldFile() {
        when(userRepository.findById("student-1")).thenReturn(Optional.of(studentUser));

        String oldKey = UUID.randomUUID() + ".pdf";
        byte[] pdfBytes = ResumeStorageServiceTest.validPdfBytes();
        String existingStorageKey = storageService.store(pdfBytes);

        Resume existing = new Resume("student-1", existingStorageKey, "old.pdf", "application/pdf", (long) pdfBytes.length);
        existing.setId("resume-1");
        existing.setUploadedAt(LocalDateTime.now().minusDays(1));

        when(resumeRepository.findByUserId("student-1")).thenReturn(Optional.of(existing));
        when(resumeRepository.saveAndFlush(any(Resume.class))).thenAnswer(inv -> inv.getArgument(0));

        MockMultipartFile newFile = new MockMultipartFile("file", "new_cv.pdf", "application/pdf", pdfBytes);
        ResumeDto updated = resumeService.uploadOrReplace("student-1", newFile);

        assertEquals("new_cv.pdf", updated.getFileName());
        assertEquals("application/pdf", updated.getContentType());
        assertEquals(pdfBytes.length, updated.getFileSize());
        assertFalse(Files.exists(tempDir.resolve(existingStorageKey)), "Old physical file should be deleted on replace");
        assertTrue(Files.exists(tempDir.resolve(existing.getStorageKey())), "New physical file should exist");
        assertFalse(Files.exists(tempDir.resolve(oldKey)));
    }

    @Test
    @DisplayName("Deletes resume metadata and physical file")
    void shouldDeleteResumeMetadataAndFile() {
        byte[] pdfBytes = ResumeStorageServiceTest.validPdfBytes();
        String key = storageService.store(pdfBytes);
        Resume resume = new Resume("student-1", key, "cv.pdf", "application/pdf", (long) pdfBytes.length);
        resume.setId("resume-1");
        resume.setUploadedAt(LocalDateTime.now());

        when(resumeRepository.findByUserId("student-1")).thenReturn(Optional.of(resume));

        resumeService.deleteMyResume("student-1");

        verify(resumeRepository).delete(resume);
        verify(resumeRepository).flush();
        assertFalse(Files.exists(tempDir.resolve(key)));
    }

    @Test
    @DisplayName("Recruiter can download own job applicant resume; unrelated recruiter gets ForbiddenException")
    void shouldEnforceRecruiterOwnershipForApplicantResume() {
        byte[] pdfBytes = ResumeStorageServiceTest.validPdfBytes();
        String key = storageService.store(pdfBytes);
        Resume resume = new Resume("student-1", key, "alex_cv.pdf", "application/pdf", (long) pdfBytes.length);
        resume.setId("resume-1");
        resume.setUploadedAt(LocalDateTime.now());

        Application app = new Application("job-1", "student-1", ApplicationStatus.APPLIED);
        app.setId("app-1");

        Job job = new Job();
        job.setId("job-1");
        job.setPostedBy("recruiter-owner");

        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(app));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(job));
        when(resumeRepository.findByUserId("student-1")).thenReturn(Optional.of(resume));

        ResumeService.ResumeDownload download = resumeService.downloadApplicantResume("app-1", "recruiter-owner");
        assertEquals("alex_cv.pdf", download.metadata().getFileName());
        assertTrue(download.resource().exists());

        assertThrows(ForbiddenException.class,
                () -> resumeService.downloadApplicantResume("app-1", "other-recruiter"));
    }

    @Test
    @DisplayName("Throws ResourceNotFoundException when applicant has no resume uploaded")
    void shouldThrowNotFoundWhenApplicantHasNoResume() {
        Application app = new Application("job-1", "student-1", ApplicationStatus.APPLIED);
        app.setId("app-1");

        Job job = new Job();
        job.setId("job-1");
        job.setPostedBy("recruiter-owner");

        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(app));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(job));
        when(resumeRepository.findByUserId("student-1")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> resumeService.downloadApplicantResume("app-1", "recruiter-owner"));
    }
}

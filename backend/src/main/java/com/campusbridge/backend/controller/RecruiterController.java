package com.campusbridge.backend.controller;

import com.campusbridge.backend.dto.ApplicantDto;
import com.campusbridge.backend.dto.JobDto;
import com.campusbridge.backend.dto.RecruiterStatsDto;
import com.campusbridge.backend.security.UserPrincipal;
import com.campusbridge.backend.service.ApplicationService;
import com.campusbridge.backend.service.JobService;
import com.campusbridge.backend.service.ResumeService;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/recruiter")
@PreAuthorize("hasRole('RECRUITER')")
public class RecruiterController {

    private final JobService jobService;
    private final ApplicationService applicationService;
    private final ResumeService resumeService;

    public RecruiterController(
            JobService jobService,
            ApplicationService applicationService,
            ResumeService resumeService
    ) {
        this.jobService = jobService;
        this.applicationService = applicationService;
        this.resumeService = resumeService;
    }

    @GetMapping("/jobs")
    public ResponseEntity<List<JobDto>> getMyJobs(@AuthenticationPrincipal UserPrincipal principal) {
        List<JobDto> jobs = jobService.getJobsByRecruiter(principal.getId());
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/jobs/applicant-counts")
    public ResponseEntity<Map<String, Long>> getJobApplicantCounts(@AuthenticationPrincipal UserPrincipal principal) {
        Map<String, Long> counts = applicationService.getApplicantCounts(principal.getId());
        return ResponseEntity.ok(counts);
    }

    @GetMapping("/jobs/{jobId}/applicants")
    public ResponseEntity<List<ApplicantDto>> getJobApplicants(
            @PathVariable String jobId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<ApplicantDto> applicants = applicationService.getApplicantsForJob(jobId, principal.getId());
        return ResponseEntity.ok(applicants);
    }

    @GetMapping("/stats")
    public ResponseEntity<RecruiterStatsDto> getRecruiterStats(@AuthenticationPrincipal UserPrincipal principal) {
        RecruiterStatsDto stats = applicationService.getRecruiterStats(principal.getId());
        return ResponseEntity.ok(stats);
    }

    @GetMapping("/applications/{applicationId}/resume/download")
    public ResponseEntity<Resource> downloadApplicantResume(
            @PathVariable String applicationId,
            @RequestParam(defaultValue = "false") boolean inline,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ResumeService.ResumeDownload download = resumeService.downloadApplicantResume(applicationId, principal.getId());
        return StudentResumeController.buildPdfResponse(download, inline);
    }
}

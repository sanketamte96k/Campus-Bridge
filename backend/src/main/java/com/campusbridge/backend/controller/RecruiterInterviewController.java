package com.campusbridge.backend.controller;

import com.campusbridge.backend.dto.*;
import com.campusbridge.backend.enums.InterviewStatus;
import com.campusbridge.backend.security.UserPrincipal;
import com.campusbridge.backend.service.InterviewService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/recruiter")
@PreAuthorize("hasRole('RECRUITER')")
public class RecruiterInterviewController {

    private final InterviewService interviewService;

    public RecruiterInterviewController(InterviewService interviewService) {
        this.interviewService = interviewService;
    }

    @PostMapping("/applications/{applicationId}/interviews")
    public ResponseEntity<RecruiterInterviewDto> scheduleInterview(
            @PathVariable String applicationId,
            @Valid @RequestBody ScheduleInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        RecruiterInterviewDto created = interviewService.scheduleInterview(applicationId, request, principal.getId());
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @GetMapping("/interviews")
    public ResponseEntity<List<RecruiterInterviewDto>> getMyInterviews(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String jobId,
            @RequestParam(required = false) String student,
            @RequestParam(required = false) InterviewStatus status,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(
                interviewService.getRecruiterInterviews(principal.getId(), date, jobId, student, status)
        );
    }

    @GetMapping("/interviews/{interviewId}")
    public ResponseEntity<RecruiterInterviewDto> getInterview(
            @PathVariable String interviewId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.getRecruiterInterview(interviewId, principal.getId()));
    }

    @PutMapping("/interviews/{interviewId}/reschedule")
    public ResponseEntity<RecruiterInterviewDto> rescheduleInterview(
            @PathVariable String interviewId,
            @Valid @RequestBody RescheduleInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.rescheduleInterview(interviewId, request, principal.getId()));
    }

    @PostMapping("/interviews/{interviewId}/cancel")
    public ResponseEntity<RecruiterInterviewDto> cancelInterview(
            @PathVariable String interviewId,
            @Valid @RequestBody CancelInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.cancelInterview(interviewId, request, principal.getId()));
    }

    @PostMapping("/interviews/{interviewId}/complete")
    public ResponseEntity<RecruiterInterviewDto> completeInterview(
            @PathVariable String interviewId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.completeInterview(interviewId, principal.getId()));
    }

    @PostMapping("/interviews/{interviewId}/feedback")
    public ResponseEntity<RecruiterInterviewDto> submitFeedback(
            @PathVariable String interviewId,
            @Valid @RequestBody InterviewFeedbackRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.submitFeedback(interviewId, request, principal.getId()));
    }

    @PostMapping("/interviews/{interviewId}/reschedule-requests/{requestId}/approve")
    public ResponseEntity<RecruiterInterviewDto> approveReschedule(
            @PathVariable String interviewId,
            @PathVariable String requestId,
            @Valid @RequestBody(required = false) ReviewRescheduleRequestDto review,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.approveRescheduleRequest(interviewId, requestId, review, principal.getId()));
    }

    @PostMapping("/interviews/{interviewId}/reschedule-requests/{requestId}/reject")
    public ResponseEntity<RecruiterInterviewDto> rejectReschedule(
            @PathVariable String interviewId,
            @PathVariable String requestId,
            @Valid @RequestBody(required = false) ReviewRescheduleRequestDto review,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.rejectRescheduleRequest(interviewId, requestId, review, principal.getId()));
    }

    @PostMapping("/interviews/{interviewId}/reschedule-requests/{requestId}/propose-alternative")
    public ResponseEntity<RecruiterInterviewDto> proposeAlternativeSlot(
            @PathVariable String interviewId,
            @PathVariable String requestId,
            @Valid @RequestBody ProposeAlternativeRequestDto request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.proposeAlternativeForReschedule(interviewId, requestId, request, principal.getId()));
    }
}

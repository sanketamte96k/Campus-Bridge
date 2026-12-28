package com.campusbridge.backend.controller;

import com.campusbridge.backend.dto.DeclineInterviewRequest;
import com.campusbridge.backend.dto.StudentInterviewDto;
import com.campusbridge.backend.dto.StudentRescheduleRequestDto;
import com.campusbridge.backend.security.UserPrincipal;
import com.campusbridge.backend.service.InterviewService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/student/interviews")
@PreAuthorize("hasRole('STUDENT')")
public class StudentInterviewController {

    private final InterviewService interviewService;

    public StudentInterviewController(InterviewService interviewService) {
        this.interviewService = interviewService;
    }

    @GetMapping
    public ResponseEntity<List<StudentInterviewDto>> getMyInterviews(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(interviewService.getStudentInterviews(principal.getId()));
    }

    @GetMapping("/{interviewId}")
    public ResponseEntity<StudentInterviewDto> getInterview(
            @PathVariable String interviewId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.getStudentInterview(interviewId, principal.getId()));
    }

    @PostMapping("/{interviewId}/accept")
    public ResponseEntity<StudentInterviewDto> acceptInterview(
            @PathVariable String interviewId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.acceptInterview(interviewId, principal.getId()));
    }

    @PostMapping("/{interviewId}/decline")
    public ResponseEntity<StudentInterviewDto> declineInterview(
            @PathVariable String interviewId,
            @Valid @RequestBody DeclineInterviewRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.declineInterview(interviewId, request, principal.getId()));
    }

    @PostMapping("/{interviewId}/reschedule-request")
    public ResponseEntity<StudentInterviewDto> requestReschedule(
            @PathVariable String interviewId,
            @Valid @RequestBody StudentRescheduleRequestDto request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(interviewService.requestReschedule(interviewId, request, principal.getId()));
    }
}

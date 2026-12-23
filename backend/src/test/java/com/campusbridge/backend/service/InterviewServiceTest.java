package com.campusbridge.backend.service;

import com.campusbridge.backend.dto.*;
import com.campusbridge.backend.entity.*;
import com.campusbridge.backend.enums.*;
import com.campusbridge.backend.exception.BadRequestException;
import com.campusbridge.backend.exception.ForbiddenException;
import com.campusbridge.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("InterviewService Unit Tests")
class InterviewServiceTest {

    @Mock private InterviewRepository interviewRepository;
    @Mock private InterviewRescheduleRequestRepository rescheduleRepository;
    @Mock private InterviewFeedbackRepository feedbackRepository;
    @Mock private ApplicationRepository applicationRepository;
    @Mock private JobRepository jobRepository;
    @Mock private UserRepository userRepository;
    @Mock private StudentProfileService profileService;
    @Mock private ResumeService resumeService;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private InterviewService interviewService;

    private Application shortlistedApp;
    private Job recruiterJob;
    private User studentUser;
    private User recruiterUser;

    @BeforeEach
    void setUp() {
        shortlistedApp = new Application("job-1", "student-1", ApplicationStatus.SHORTLISTED);
        shortlistedApp.setId("app-1");

        recruiterJob = new Job();
        recruiterJob.setId("job-1");
        recruiterJob.setTitle("Backend Engineer");
        recruiterJob.setCompany("Cloudmesh");
        recruiterJob.setLocation("Pune");
        recruiterJob.setPostedBy("recruiter-1");

        studentUser = new User("student-1", "Alex Rivera", "alex@campusbridge.edu", "hash", Role.STUDENT);
        recruiterUser = new User("recruiter-1", "Sarah Jenkins", "sarah@campusbridge.edu", "hash", Role.RECRUITER);
    }

    private ScheduleInterviewRequest validOnlineRequest() {
        ScheduleInterviewRequest req = new ScheduleInterviewRequest();
        req.setTitle("Technical Round 1");
        req.setInterviewDate(LocalDate.now().plusDays(2));
        req.setStartTime(LocalTime.of(10, 0));
        req.setEndTime(LocalTime.of(11, 0));
        req.setTimezone("Asia/Kolkata");
        req.setInterviewMode(InterviewMode.ONLINE);
        req.setMeetingUrl("https://meet.google.com/abc-defg-hij");
        req.setInterviewRound(InterviewRound.TECHNICAL);
        req.setInstructions("Prepare Java and Spring Boot.");
        return req;
    }

    @Test
    @DisplayName("Schedules online interview for shortlisted applicant and notifies student")
    void shouldScheduleInterviewSuccessfully() {
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(recruiterJob));
        when(interviewRepository.findByApplicationIdOrderByRoundNumberAsc("app-1")).thenReturn(Collections.emptyList());
        when(interviewRepository.save(any(Interview.class))).thenAnswer(inv -> {
            Interview i = inv.getArgument(0);
            i.setId("int-1");
            return i;
        });
        when(applicationRepository.findAllById(any())).thenReturn(List.of(shortlistedApp));
        when(jobRepository.findAllById(any())).thenReturn(List.of(recruiterJob));
        when(userRepository.findAllById(any())).thenReturn(List.of(studentUser));
        when(resumeService.getResumesByUserIds(any())).thenReturn(Collections.emptyMap());
        when(rescheduleRepository.findByInterviewIdInOrderByCreatedAtDesc(any())).thenReturn(Collections.emptyList());
        when(feedbackRepository.findByInterviewIdIn(any())).thenReturn(Collections.emptyList());

        RecruiterInterviewDto result = interviewService.scheduleInterview("app-1", validOnlineRequest(), "recruiter-1");

        assertEquals("int-1", result.getId());
        assertEquals(InterviewStatus.PENDING_RESPONSE, result.getStatus());
        assertEquals(ApplicationStatus.INTERVIEW_SCHEDULED, shortlistedApp.getStatus());
        assertEquals(1, result.getRoundNumber());
        verify(notificationService).createNotification(
                eq("student-1"),
                eq(NotificationType.INTERVIEW_SCHEDULED),
                anyString(),
                anyString(),
                eq("app-1"),
                eq("int-1")
        );
    }

    @Test
    @DisplayName("Rejects scheduling for non-shortlisted applicants, past dates, invalid end time, invalid URL, and missing venue")
    void shouldRejectInvalidSchedulingInputs() {
        // Non-shortlisted (APPLIED)
        Application appliedApp = new Application("job-1", "student-1", ApplicationStatus.APPLIED);
        appliedApp.setId("app-applied");
        when(applicationRepository.findById("app-applied")).thenReturn(Optional.of(appliedApp));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(recruiterJob));
        assertThrows(BadRequestException.class,
                () -> interviewService.scheduleInterview("app-applied", validOnlineRequest(), "recruiter-1"));

        // Valid shortlisted app for field validation tests
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(interviewRepository.findByApplicationIdOrderByRoundNumberAsc("app-1")).thenReturn(Collections.emptyList());

        // Past date
        ScheduleInterviewRequest pastReq = validOnlineRequest();
        pastReq.setInterviewDate(LocalDate.now().minusDays(1));
        assertThrows(BadRequestException.class,
                () -> interviewService.scheduleInterview("app-1", pastReq, "recruiter-1"));

        // End time before start time
        ScheduleInterviewRequest badTimeReq = validOnlineRequest();
        badTimeReq.setStartTime(LocalTime.of(14, 0));
        badTimeReq.setEndTime(LocalTime.of(13, 0));
        assertThrows(BadRequestException.class,
                () -> interviewService.scheduleInterview("app-1", badTimeReq, "recruiter-1"));

        // Invalid online URL
        ScheduleInterviewRequest badUrlReq = validOnlineRequest();
        badUrlReq.setMeetingUrl("not-a-valid-url");
        assertThrows(BadRequestException.class,
                () -> interviewService.scheduleInterview("app-1", badUrlReq, "recruiter-1"));

        // Offline missing venue
        ScheduleInterviewRequest missingVenueReq = validOnlineRequest();
        missingVenueReq.setInterviewMode(InterviewMode.OFFLINE);
        missingVenueReq.setMeetingUrl(null);
        missingVenueReq.setVenue("   ");
        assertThrows(BadRequestException.class,
                () -> interviewService.scheduleInterview("app-1", missingVenueReq, "recruiter-1"));
    }

    @Test
    @DisplayName("Enforces recruiter and student ownership on interview operations")
    void shouldEnforceOwnership() {
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(recruiterJob));

        assertThrows(ForbiddenException.class,
                () -> interviewService.scheduleInterview("app-1", validOnlineRequest(), "other-recruiter"));

        Interview interview = new Interview();
        interview.setId("int-1");
        interview.setApplicationId("app-1");
        interview.setRecruiterId("recruiter-1");
        interview.setStatus(InterviewStatus.PENDING_RESPONSE);
        when(interviewRepository.findById("int-1")).thenReturn(Optional.of(interview));

        assertThrows(ForbiddenException.class,
                () -> interviewService.acceptInterview("int-1", "other-student"));

        assertThrows(ForbiddenException.class,
                () -> interviewService.completeInterview("int-1", "other-recruiter"));
    }

    @Test
    @DisplayName("Reschedule request preserves original interview date/time until recruiter approves")
    void shouldKeepOriginalSlotWhenStudentRequestsReschedule() {
        LocalDate originalDate = LocalDate.now().plusDays(3);
        LocalTime originalStart = LocalTime.of(10, 0);
        LocalTime originalEnd = LocalTime.of(11, 0);

        Interview interview = new Interview();
        interview.setId("int-1");
        interview.setApplicationId("app-1");
        interview.setRecruiterId("recruiter-1");
        interview.setTitle("Technical Round");
        interview.setInterviewDate(originalDate);
        interview.setStartTime(originalStart);
        interview.setEndTime(originalEnd);
        interview.setTimezone("Asia/Kolkata");
        interview.setInterviewMode(InterviewMode.ONLINE);
        interview.setMeetingUrl("https://meet.google.com/abc");
        interview.setInterviewRound(InterviewRound.TECHNICAL);
        interview.setStatus(InterviewStatus.PENDING_RESPONSE);

        when(interviewRepository.findById("int-1")).thenReturn(Optional.of(interview));
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(rescheduleRepository.existsByInterviewIdAndStatus("int-1", RescheduleRequestStatus.PENDING))
                .thenReturn(false);
        when(interviewRepository.save(any(Interview.class))).thenAnswer(inv -> inv.getArgument(0));
        when(applicationRepository.findAllById(any())).thenReturn(List.of(shortlistedApp));
        when(jobRepository.findAllById(any())).thenReturn(List.of(recruiterJob));
        when(userRepository.findAllById(any())).thenReturn(List.of(studentUser, recruiterUser));
        when(rescheduleRepository.findByInterviewIdInOrderByCreatedAtDesc(any())).thenReturn(Collections.emptyList());
        when(feedbackRepository.findByInterviewIdIn(any())).thenReturn(Collections.emptyList());

        StudentRescheduleRequestDto req = new StudentRescheduleRequestDto();
        req.setProposedDate(LocalDate.now().plusDays(5));
        req.setProposedStartTime(LocalTime.of(15, 0));
        req.setProposedEndTime(LocalTime.of(16, 0));
        req.setReasonCategory(RescheduleReasonCategory.EXAM_COMMITMENT);
        req.setReason("College exam clash");
        req.setAdditionalMessage("Available any time after 2 PM on Friday.");

        StudentInterviewDto dto = interviewService.requestReschedule("int-1", req, "student-1");

        assertEquals(InterviewStatus.RESCHEDULE_REQUESTED, dto.getStatus());
        assertEquals(originalDate, interview.getInterviewDate());
        assertEquals(originalStart, interview.getStartTime());
        assertEquals(originalEnd, interview.getEndTime());

        org.mockito.ArgumentCaptor<InterviewRescheduleRequest> captor =
                org.mockito.ArgumentCaptor.forClass(InterviewRescheduleRequest.class);
        verify(rescheduleRepository).save(captor.capture());
        InterviewRescheduleRequest savedReq = captor.getValue();
        assertEquals(originalDate, savedReq.getOriginalDate());
        assertEquals(originalStart, savedReq.getOriginalStartTime());
        assertEquals(originalEnd, savedReq.getOriginalEndTime());
        assertEquals(RescheduleReasonCategory.EXAM_COMMITMENT, savedReq.getReasonCategory());
        assertEquals("Available any time after 2 PM on Friday.", savedReq.getAdditionalMessage());

        verify(notificationService).createNotification(
                eq("recruiter-1"),
                eq(NotificationType.RESCHEDULE_REQUESTED),
                anyString(),
                anyString(),
                eq("app-1"),
                eq("int-1")
        );
        verify(notificationService).createNotification(
                eq("student-1"),
                eq(NotificationType.RESCHEDULE_REQUESTED),
                anyString(),
                anyString(),
                eq("app-1"),
                eq("int-1")
        );
    }

    @Test
    @DisplayName("Prevents feedback submission or selection before interview completion")
    void shouldPreventFeedbackBeforeCompletion() {
        Interview confirmed = new Interview();
        confirmed.setId("int-1");
        confirmed.setApplicationId("app-1");
        confirmed.setRecruiterId("recruiter-1");
        confirmed.setStatus(InterviewStatus.CONFIRMED);

        when(interviewRepository.findById("int-1")).thenReturn(Optional.of(confirmed));
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(recruiterJob));

        InterviewFeedbackRequest fb = new InterviewFeedbackRequest();
        fb.setTechnicalRating(5);
        fb.setCommunicationRating(5);
        fb.setProblemSolvingRating(5);
        fb.setOverallRating(5);
        fb.setRecommendation(InterviewRecommendation.SELECTED);

        assertThrows(BadRequestException.class,
                () -> interviewService.submitFeedback("int-1", fb, "recruiter-1"));
    }

    @Test
    @DisplayName("Prevents duplicate pending reschedule requests and invalid statuses or dates")
    void shouldRejectDuplicateOrInvalidRescheduleRequests() {
        Interview confirmed = new Interview();
        confirmed.setId("int-1");
        confirmed.setApplicationId("app-1");
        confirmed.setRecruiterId("recruiter-1");
        confirmed.setInterviewDate(LocalDate.now().plusDays(2));
        confirmed.setStartTime(LocalTime.of(10, 0));
        confirmed.setEndTime(LocalTime.of(11, 0));
        confirmed.setTimezone("Asia/Kolkata");
        confirmed.setStatus(InterviewStatus.CONFIRMED);

        when(interviewRepository.findById("int-1")).thenReturn(Optional.of(confirmed));
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(rescheduleRepository.existsByInterviewIdAndStatus("int-1", RescheduleRequestStatus.PENDING))
                .thenReturn(true);

        StudentRescheduleRequestDto req = new StudentRescheduleRequestDto();
        req.setProposedDate(LocalDate.now().plusDays(4));
        req.setProposedStartTime(LocalTime.of(11, 0));
        req.setProposedEndTime(LocalTime.of(12, 0));
        req.setReasonCategory(RescheduleReasonCategory.EMERGENCY);
        req.setReason("Family medical emergency");

        assertThrows(BadRequestException.class,
                () -> interviewService.requestReschedule("int-1", req, "student-1"));

        // Past date rejected when no pending request exists
        when(rescheduleRepository.existsByInterviewIdAndStatus("int-1", RescheduleRequestStatus.PENDING))
                .thenReturn(false);
        req.setProposedDate(LocalDate.now().minusDays(1));
        assertThrows(BadRequestException.class,
                () -> interviewService.requestReschedule("int-1", req, "student-1"));

        // Completed interview cannot be rescheduled
        confirmed.setStatus(InterviewStatus.COMPLETED);
        req.setProposedDate(LocalDate.now().plusDays(4));
        assertThrows(BadRequestException.class,
                () -> interviewService.requestReschedule("int-1", req, "student-1"));
    }

    @Test
    @DisplayName("Preserves original slot on rejection and marks ALTERNATIVE_PROPOSED when recruiter proposes another slot")
    void shouldHandleRejectionAndAlternativeProposalWithAuditHistory() {
        LocalDate originalDate = LocalDate.now().plusDays(3);
        LocalTime originalStart = LocalTime.of(10, 0);
        LocalTime originalEnd = LocalTime.of(11, 0);

        Interview interview = new Interview();
        interview.setId("int-1");
        interview.setApplicationId("app-1");
        interview.setRecruiterId("recruiter-1");
        interview.setTitle("Technical Round");
        interview.setInterviewDate(originalDate);
        interview.setStartTime(originalStart);
        interview.setEndTime(originalEnd);
        interview.setTimezone("Asia/Kolkata");
        interview.setInterviewMode(InterviewMode.ONLINE);
        interview.setMeetingUrl("https://meet.google.com/abc");
        interview.setInterviewRound(InterviewRound.TECHNICAL);
        interview.setStatus(InterviewStatus.RESCHEDULE_REQUESTED);

        InterviewRescheduleRequest pendingReq = new InterviewRescheduleRequest();
        pendingReq.setId("req-1");
        pendingReq.setInterviewId("int-1");
        pendingReq.setRequestedBy("student-1");
        pendingReq.setOriginalDate(originalDate);
        pendingReq.setOriginalStartTime(originalStart);
        pendingReq.setOriginalEndTime(originalEnd);
        pendingReq.setProposedDate(LocalDate.now().plusDays(5));
        pendingReq.setProposedStartTime(LocalTime.of(14, 0));
        pendingReq.setProposedEndTime(LocalTime.of(15, 0));
        pendingReq.setReasonCategory(RescheduleReasonCategory.MEDICAL);
        pendingReq.setReason("Clinic appointment");
        pendingReq.setStatus(RescheduleRequestStatus.PENDING);

        when(interviewRepository.findById("int-1")).thenReturn(Optional.of(interview));
        when(applicationRepository.findById("app-1")).thenReturn(Optional.of(shortlistedApp));
        when(jobRepository.findById("job-1")).thenReturn(Optional.of(recruiterJob));
        when(rescheduleRepository.findById("req-1")).thenReturn(Optional.of(pendingReq));
        when(interviewRepository.save(any(Interview.class))).thenAnswer(inv -> inv.getArgument(0));
        when(applicationRepository.findAllById(any())).thenReturn(List.of(shortlistedApp));
        when(jobRepository.findAllById(any())).thenReturn(List.of(recruiterJob));
        when(userRepository.findAllById(any())).thenReturn(List.of(studentUser));
        when(rescheduleRepository.findByInterviewIdInOrderByCreatedAtDesc(any())).thenReturn(List.of(pendingReq));
        when(feedbackRepository.findByInterviewIdIn(any())).thenReturn(Collections.emptyList());

        ReviewRescheduleRequestDto rejectDto = new ReviewRescheduleRequestDto();
        rejectDto.setReviewerNote("Panel unavailable on that date.");

        RecruiterInterviewDto rejectedRes = interviewService.rejectRescheduleRequest("int-1", "req-1", rejectDto, "recruiter-1");

        assertEquals(InterviewStatus.PENDING_RESPONSE, rejectedRes.getStatus());
        assertEquals(originalDate, interview.getInterviewDate());
        assertEquals(RescheduleRequestStatus.REJECTED, pendingReq.getStatus());
        assertEquals("Panel unavailable on that date.", pendingReq.getReviewerNote());
        assertNotNull(pendingReq.getReviewedAt());
        verify(notificationService).createNotification(
                eq("student-1"),
                eq(NotificationType.RESCHEDULE_REJECTED),
                anyString(),
                anyString(),
                eq("app-1"),
                eq("int-1")
        );

        // Now test recruiter proposing alternative date/time without overwriting original schedule until student confirms
        pendingReq.setStatus(RescheduleRequestStatus.PENDING);
        pendingReq.setReviewedAt(null);
        interview.setStatus(InterviewStatus.RESCHEDULE_REQUESTED);

        LocalDate altDate = LocalDate.now().plusDays(7);
        ProposeAlternativeRequestDto altDto = new ProposeAlternativeRequestDto();
        altDto.setAlternativeDate(altDate);
        altDto.setAlternativeStartTime(LocalTime.of(16, 0));
        altDto.setAlternativeEndTime(LocalTime.of(17, 0));
        altDto.setReviewerNote("How about next Monday afternoon?");

        RecruiterInterviewDto altRes = interviewService.proposeAlternativeForReschedule("int-1", "req-1", altDto, "recruiter-1");

        assertEquals(InterviewStatus.RESCHEDULE_REQUESTED, altRes.getStatus());
        assertEquals(originalDate, interview.getInterviewDate());
        assertEquals(altDate, pendingReq.getAlternativeDate());
        assertEquals(RescheduleRequestStatus.ALTERNATIVE_PROPOSED, pendingReq.getStatus());
        assertEquals("How about next Monday afternoon?", pendingReq.getReviewerNote());
        assertNotNull(pendingReq.getReviewedAt());
        assertNull(pendingReq.getFinalConfirmedAt());
        verify(notificationService).createNotification(
                eq("student-1"),
                eq(NotificationType.RESCHEDULE_ALTERNATIVE_PROPOSED),
                anyString(),
                anyString(),
                eq("app-1"),
                eq("int-1")
        );

        // Student confirms alternative -> interview date updates and finalConfirmedAt recorded
        when(rescheduleRepository.findByInterviewIdAndStatus("int-1", RescheduleRequestStatus.ALTERNATIVE_PROPOSED))
                .thenReturn(List.of(pendingReq));
        when(userRepository.findAllById(any())).thenReturn(List.of(studentUser, recruiterUser));

        StudentInterviewDto confirmedAlt = interviewService.acceptInterview("int-1", "student-1");
        assertEquals(InterviewStatus.CONFIRMED, confirmedAlt.getStatus());
        assertEquals(altDate, interview.getInterviewDate());
        assertNotNull(pendingReq.getFinalConfirmedAt());
        verify(notificationService, times(2)).createNotification(
                anyString(),
                eq(NotificationType.INTERVIEW_ACCEPTED),
                anyString(),
                anyString(),
                eq("app-1"),
                eq("int-1")
        );
    }
}

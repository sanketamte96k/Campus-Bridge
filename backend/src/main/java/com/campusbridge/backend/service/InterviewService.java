package com.campusbridge.backend.service;

import com.campusbridge.backend.dto.*;
import com.campusbridge.backend.entity.*;
import com.campusbridge.backend.enums.*;
import com.campusbridge.backend.exception.BadRequestException;
import com.campusbridge.backend.exception.ForbiddenException;
import com.campusbridge.backend.exception.ResourceNotFoundException;
import com.campusbridge.backend.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class InterviewService {

    private static final Set<InterviewStatus> ACTIVE_INTERVIEW_STATUSES = Set.of(
            InterviewStatus.PENDING_RESPONSE,
            InterviewStatus.CONFIRMED,
            InterviewStatus.RESCHEDULE_REQUESTED
    );

    private final InterviewRepository interviewRepository;
    private final InterviewRescheduleRequestRepository rescheduleRepository;
    private final InterviewFeedbackRepository feedbackRepository;
    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final StudentProfileService profileService;
    private final ResumeService resumeService;
    private final NotificationService notificationService;

    public InterviewService(
            InterviewRepository interviewRepository,
            InterviewRescheduleRequestRepository rescheduleRepository,
            InterviewFeedbackRepository feedbackRepository,
            ApplicationRepository applicationRepository,
            JobRepository jobRepository,
            UserRepository userRepository,
            StudentProfileService profileService,
            ResumeService resumeService,
            NotificationService notificationService
    ) {
        this.interviewRepository = interviewRepository;
        this.rescheduleRepository = rescheduleRepository;
        this.feedbackRepository = feedbackRepository;
        this.applicationRepository = applicationRepository;
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.profileService = profileService;
        this.resumeService = resumeService;
        this.notificationService = notificationService;
    }

    @Transactional
    public RecruiterInterviewDto scheduleInterview(
            String applicationId,
            ScheduleInterviewRequest request,
            String recruiterId
    ) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found with id: " + applicationId));

        Job job = jobRepository.findById(application.getJobId())
                .orElseThrow(() -> new ResourceNotFoundException("Associated job not found."));

        verifyRecruiterOwnsJob(job, recruiterId);

        if (application.getStatus() != ApplicationStatus.SHORTLISTED
                && application.getStatus() != ApplicationStatus.INTERVIEW_COMPLETED) {
            throw new BadRequestException(
                    "Only shortlisted applicants or candidates who completed a previous round can be scheduled for an interview."
            );
        }

        List<Interview> existingInterviews = interviewRepository.findByApplicationIdOrderByRoundNumberAsc(applicationId);
        boolean hasActiveInterview = existingInterviews.stream()
                .anyMatch(i -> ACTIVE_INTERVIEW_STATUSES.contains(i.getStatus()));
        if (hasActiveInterview) {
            throw new BadRequestException("An active interview is already scheduled for this application.");
        }

        ZoneId zoneId = resolveZoneId(request.getTimezone());
        validateDateTimeSlot(request.getInterviewDate(), request.getStartTime(), request.getEndTime(), zoneId, true);
        LocationSpec location = validateModeAndLocation(
                request.getInterviewMode(),
                request.getMeetingUrl(),
                request.getVenue()
        );

        int nextRound = existingInterviews.stream()
                .mapToInt(i -> i.getRoundNumber() != null ? i.getRoundNumber() : 1)
                .max()
                .orElse(0) + 1;

        Interview interview = new Interview();
        interview.setApplicationId(applicationId);
        interview.setRecruiterId(recruiterId);
        interview.setRoundNumber(nextRound);
        interview.setTitle(request.getTitle().trim());
        interview.setInterviewDate(request.getInterviewDate());
        interview.setStartTime(request.getStartTime());
        interview.setEndTime(request.getEndTime());
        interview.setTimezone(zoneId.getId());
        interview.setInterviewMode(request.getInterviewMode());
        interview.setMeetingUrl(location.meetingUrl());
        interview.setVenue(location.venue());
        interview.setInterviewRound(request.getInterviewRound());
        interview.setInstructions(trimOrNull(request.getInstructions()));
        interview.setStatus(InterviewStatus.PENDING_RESPONSE);

        Interview savedInterview = interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
        applicationRepository.save(application);

        notificationService.createNotification(
                application.getUserId(),
                NotificationType.INTERVIEW_SCHEDULED,
                "Interview scheduled: " + job.getTitle(),
                "Round " + nextRound + " (" + savedInterview.getTitle() + ") on "
                        + savedInterview.getInterviewDate() + " at " + formatTime(savedInterview.getStartTime())
                        + " (" + savedInterview.getTimezone() + "). Please respond.",
                application.getId(),
                savedInterview.getId()
        );

        return hydrateRecruiterDtos(List.of(savedInterview)).get(0);
    }

    @Transactional(readOnly = true)
    public List<RecruiterInterviewDto> getRecruiterInterviews(
            String recruiterId,
            LocalDate dateFilter,
            String jobIdFilter,
            String studentQuery,
            InterviewStatus statusFilter
    ) {
        List<Interview> interviews = interviewRepository.findByRecruiterIdOrderByInterviewDateAscStartTimeAsc(recruiterId);
        List<RecruiterInterviewDto> hydrated = hydrateRecruiterDtos(interviews);

        String normalizedStudentQuery = studentQuery != null ? studentQuery.trim().toLowerCase(Locale.ROOT) : "";

        return hydrated.stream()
                .filter(dto -> dateFilter == null || dateFilter.toString().equals(dto.getInterviewDate()))
                .filter(dto -> jobIdFilter == null || jobIdFilter.isBlank() || jobIdFilter.equals(dto.getJobId()))
                .filter(dto -> statusFilter == null || statusFilter == dto.getStatus())
                .filter(dto -> {
                    if (normalizedStudentQuery.isEmpty()) {
                        return true;
                    }
                    String name = dto.getStudentName() != null ? dto.getStudentName().toLowerCase(Locale.ROOT) : "";
                    String email = dto.getStudentEmail() != null ? dto.getStudentEmail().toLowerCase(Locale.ROOT) : "";
                    return name.contains(normalizedStudentQuery) || email.contains(normalizedStudentQuery);
                })
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public RecruiterInterviewDto getRecruiterInterview(String interviewId, String recruiterId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));

        verifyRecruiterOwnsInterview(interview, recruiterId);
        return hydrateRecruiterDtos(List.of(interview)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto rescheduleInterview(
            String interviewId,
            RescheduleInterviewRequest request,
            String recruiterId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        if (!ACTIVE_INTERVIEW_STATUSES.contains(interview.getStatus())) {
            throw new BadRequestException("Cannot reschedule an interview in status " + interview.getStatus() + ".");
        }

        ZoneId zoneId = resolveZoneId(
                request.getTimezone() != null && !request.getTimezone().isBlank()
                        ? request.getTimezone()
                        : interview.getTimezone()
        );
        validateDateTimeSlot(request.getInterviewDate(), request.getStartTime(), request.getEndTime(), zoneId, true);

        InterviewMode targetMode = request.getInterviewMode() != null
                ? request.getInterviewMode()
                : interview.getInterviewMode();
        LocationSpec location = validateModeAndLocation(
                targetMode,
                request.getMeetingUrl() != null ? request.getMeetingUrl() : interview.getMeetingUrl(),
                request.getVenue() != null ? request.getVenue() : interview.getVenue()
        );

        // Handle open reschedule requests cleanly: preserve history & distinguish alternative proposals
        List<InterviewRescheduleRequest> pendingRequests = rescheduleRepository.findByInterviewIdAndStatus(
                interviewId,
                RescheduleRequestStatus.PENDING
        );
        boolean hadPendingRequest = !pendingRequests.isEmpty();
        if (hadPendingRequest) {
            String customNote = trimOrNull(request.getReviewerNote());
            String proposalSummary = "Alternative time proposed: " + request.getInterviewDate()
                    + " (" + formatTime(request.getStartTime()) + "-" + formatTime(request.getEndTime()) + ")";
            String noteToStore = customNote != null ? customNote : proposalSummary;
            closePendingRescheduleRequests(interviewId, RescheduleRequestStatus.ALTERNATIVE_PROPOSED, noteToStore);
        }

        interview.setInterviewDate(request.getInterviewDate());
        interview.setStartTime(request.getStartTime());
        interview.setEndTime(request.getEndTime());
        interview.setTimezone(zoneId.getId());
        interview.setInterviewMode(targetMode);
        interview.setMeetingUrl(location.meetingUrl());
        interview.setVenue(location.venue());
        if (request.getInstructions() != null) {
            interview.setInstructions(trimOrNull(request.getInstructions()));
        }
        interview.setStatus(InterviewStatus.PENDING_RESPONSE);
        interview.setRespondedAt(null);
        interview.setResponseReason(null);

        Interview saved = interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
        applicationRepository.save(application);

        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your application";

        if (hadPendingRequest) {
            String noteSuffix = trimOrNull(request.getReviewerNote()) != null
                    ? " Note: " + trimOrNull(request.getReviewerNote())
                    : "";
            notificationService.createNotification(
                    application.getUserId(),
                    NotificationType.RESCHEDULE_ALTERNATIVE_PROPOSED,
                    "Alternative interview time proposed: " + jobTitle,
                    "Your reschedule request was reviewed and the recruiter proposed "
                            + saved.getInterviewDate() + " at " + formatTime(saved.getStartTime())
                            + "-" + formatTime(saved.getEndTime()) + " (" + saved.getTimezone() + ")." + noteSuffix,
                    application.getId(),
                    saved.getId()
            );
        } else {
            notificationService.createNotification(
                    application.getUserId(),
                    NotificationType.INTERVIEW_RESCHEDULED,
                    "Interview rescheduled: " + jobTitle,
                    "Your interview (" + saved.getTitle() + ") has been moved to "
                            + saved.getInterviewDate() + " at " + formatTime(saved.getStartTime())
                            + " (" + saved.getTimezone() + "). Please confirm.",
                    application.getId(),
                    saved.getId()
            );
        }

        return hydrateRecruiterDtos(List.of(saved)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto cancelInterview(
            String interviewId,
            CancelInterviewRequest request,
            String recruiterId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        if (!ACTIVE_INTERVIEW_STATUSES.contains(interview.getStatus())) {
            throw new BadRequestException("Cannot cancel an interview in status " + interview.getStatus() + ".");
        }

        closePendingRescheduleRequests(interviewId, RescheduleRequestStatus.REJECTED, "Interview was cancelled.");

        interview.setStatus(InterviewStatus.CANCELLED);
        interview.setCancelledAt(LocalDateTime.now());
        interview.setResponseReason(request.getReason().trim());

        Interview saved = interviewRepository.save(interview);
        restoreApplicationStatusAfterCancellationOrDecline(application);

        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your application";

        notificationService.createNotification(
                application.getUserId(),
                NotificationType.INTERVIEW_CANCELLED,
                "Interview cancelled: " + jobTitle,
                "Your interview (" + saved.getTitle() + ") was cancelled. Reason: " + saved.getResponseReason(),
                application.getId(),
                saved.getId()
        );

        return hydrateRecruiterDtos(List.of(saved)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto completeInterview(String interviewId, String recruiterId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        if (interview.getStatus() != InterviewStatus.CONFIRMED) {
            throw new BadRequestException("Only confirmed interviews can be marked as completed.");
        }

        interview.setStatus(InterviewStatus.COMPLETED);
        interview.setCompletedAt(LocalDateTime.now());
        Interview saved = interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_COMPLETED);
        applicationRepository.save(application);

        return hydrateRecruiterDtos(List.of(saved)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto submitFeedback(
            String interviewId,
            InterviewFeedbackRequest request,
            String recruiterId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        if (interview.getStatus() != InterviewStatus.COMPLETED) {
            throw new BadRequestException("Interview must be marked completed before submitting feedback.");
        }

        if (feedbackRepository.findByInterviewId(interviewId).isPresent()) {
            throw new BadRequestException("Feedback has already been submitted for this interview.");
        }

        InterviewFeedback feedback = new InterviewFeedback();
        feedback.setInterviewId(interviewId);
        feedback.setRecruiterId(recruiterId);
        feedback.setTechnicalRating(request.getTechnicalRating());
        feedback.setCommunicationRating(request.getCommunicationRating());
        feedback.setProblemSolvingRating(request.getProblemSolvingRating());
        feedback.setOverallRating(request.getOverallRating());
        feedback.setStrengths(trimOrNull(request.getStrengths()));
        feedback.setImprovementAreas(trimOrNull(request.getImprovementAreas()));
        feedback.setInterviewerNotes(trimOrNull(request.getInterviewerNotes()));
        feedback.setRecommendation(request.getRecommendation());
        feedbackRepository.save(feedback);

        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "the role";

        if (request.getRecommendation() == InterviewRecommendation.SELECTED) {
            application.setStatus(ApplicationStatus.SELECTED);
            application.setDecisionAt(LocalDateTime.now());
            applicationRepository.save(application);

            notificationService.createNotification(
                    application.getUserId(),
                    NotificationType.APPLICATION_DECISION,
                    "Application selected: " + jobTitle,
                    "Congratulations! Following your interview, you have been selected for " + jobTitle + ".",
                    application.getId(),
                    interview.getId()
            );
        } else if (request.getRecommendation() == InterviewRecommendation.REJECTED) {
            application.setStatus(ApplicationStatus.REJECTED);
            application.setDecisionAt(LocalDateTime.now());
            applicationRepository.save(application);

            notificationService.createNotification(
                    application.getUserId(),
                    NotificationType.APPLICATION_DECISION,
                    "Application update: " + jobTitle,
                    "Your application decision for " + jobTitle + " has been updated.",
                    application.getId(),
                    interview.getId()
            );
        } else {
            application.setStatus(ApplicationStatus.INTERVIEW_COMPLETED);
            applicationRepository.save(application);
        }

        return hydrateRecruiterDtos(List.of(interview)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto approveRescheduleRequest(
            String interviewId,
            String requestId,
            ReviewRescheduleRequestDto reviewDto,
            String recruiterId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        InterviewRescheduleRequest req = rescheduleRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Reschedule request not found."));

        if (!req.getInterviewId().equals(interviewId)) {
            throw new BadRequestException("Reschedule request does not belong to this interview.");
        }
        if (req.getStatus() != RescheduleRequestStatus.PENDING) {
            throw new BadRequestException("Only pending reschedule requests can be approved.");
        }

        ZoneId zoneId = resolveZoneId(interview.getTimezone());
        validateDateTimeSlot(req.getProposedDate(), req.getProposedStartTime(), req.getProposedEndTime(), zoneId, true);

        LocalDateTime now = LocalDateTime.now();
        req.setStatus(RescheduleRequestStatus.APPROVED);
        req.setReviewedAt(now);
        req.setFinalConfirmedAt(now);
        req.setReviewerNote(reviewDto != null ? trimOrNull(reviewDto.getReviewerNote()) : null);
        rescheduleRepository.save(req);

        interview.setInterviewDate(req.getProposedDate());
        interview.setStartTime(req.getProposedStartTime());
        interview.setEndTime(req.getProposedEndTime());
        interview.setStatus(InterviewStatus.CONFIRMED);
        interview.setRespondedAt(now);
        interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_CONFIRMED);
        applicationRepository.save(application);

        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your interview";

        notificationService.createNotification(
                application.getUserId(),
                NotificationType.RESCHEDULE_APPROVED,
                "Reschedule approved: " + jobTitle,
                "Your proposed time (" + req.getProposedDate() + " at " + formatTime(req.getProposedStartTime())
                        + ") was approved and confirmed.",
                application.getId(),
                interview.getId()
        );

        return hydrateRecruiterDtos(List.of(interview)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto rejectRescheduleRequest(
            String interviewId,
            String requestId,
            ReviewRescheduleRequestDto reviewDto,
            String recruiterId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        InterviewRescheduleRequest req = rescheduleRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Reschedule request not found."));

        if (!req.getInterviewId().equals(interviewId)) {
            throw new BadRequestException("Reschedule request does not belong to this interview.");
        }
        if (req.getStatus() != RescheduleRequestStatus.PENDING) {
            throw new BadRequestException("Only pending reschedule requests can be rejected.");
        }

        req.setStatus(RescheduleRequestStatus.REJECTED);
        req.setReviewedAt(LocalDateTime.now());
        req.setReviewerNote(reviewDto != null ? trimOrNull(reviewDto.getReviewerNote()) : null);
        rescheduleRepository.save(req);

        // Preserve original slot and return interview to PENDING_RESPONSE so student can accept/decline
        interview.setStatus(InterviewStatus.PENDING_RESPONSE);
        interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
        applicationRepository.save(application);

        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your interview";
        String noteSuffix = req.getReviewerNote() != null ? " Note: " + req.getReviewerNote() : "";

        notificationService.createNotification(
                application.getUserId(),
                NotificationType.RESCHEDULE_REJECTED,
                "Reschedule request declined: " + jobTitle,
                "Your reschedule request could not be accommodated. Original schedule remains active ("
                        + interview.getInterviewDate() + " at " + formatTime(interview.getStartTime()) + ")." + noteSuffix,
                application.getId(),
                interview.getId()
        );

        return hydrateRecruiterDtos(List.of(interview)).get(0);
    }

    @Transactional
    public RecruiterInterviewDto proposeAlternativeForReschedule(
            String interviewId,
            String requestId,
            ProposeAlternativeRequestDto request,
            String recruiterId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyRecruiterOwnsInterview(interview, recruiterId);

        InterviewRescheduleRequest req = rescheduleRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Reschedule request not found."));

        if (!req.getInterviewId().equals(interviewId)) {
            throw new BadRequestException("Reschedule request does not belong to this interview.");
        }
        if (req.getStatus() != RescheduleRequestStatus.PENDING) {
            throw new BadRequestException("Only pending reschedule requests can receive an alternative proposal.");
        }

        ZoneId zoneId = resolveZoneId(interview.getTimezone());
        validateDateTimeSlot(
                request.getAlternativeDate(),
                request.getAlternativeStartTime(),
                request.getAlternativeEndTime(),
                zoneId,
                true
        );

        if (req.getOriginalDate() == null) {
            req.setOriginalDate(interview.getInterviewDate());
            req.setOriginalStartTime(interview.getStartTime());
            req.setOriginalEndTime(interview.getEndTime());
        }
        req.setAlternativeDate(request.getAlternativeDate());
        req.setAlternativeStartTime(request.getAlternativeStartTime());
        req.setAlternativeEndTime(request.getAlternativeEndTime());
        req.setStatus(RescheduleRequestStatus.ALTERNATIVE_PROPOSED);
        req.setReviewedAt(LocalDateTime.now());
        req.setReviewerNote(trimOrNull(request.getReviewerNote()));
        rescheduleRepository.save(req);

        // Keep original interview schedule unchanged until the student confirms the alternative slot
        interview.setStatus(InterviewStatus.RESCHEDULE_REQUESTED);
        interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
        applicationRepository.save(application);

        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your interview";
        String noteSuffix = req.getReviewerNote() != null ? " Note: " + req.getReviewerNote() : "";

        notificationService.createNotification(
                application.getUserId(),
                NotificationType.RESCHEDULE_ALTERNATIVE_PROPOSED,
                "Alternative interview time proposed: " + jobTitle,
                "Recruiter proposed an alternative slot: " + req.getAlternativeDate() + " at "
                        + formatTime(req.getAlternativeStartTime()) + "-" + formatTime(req.getAlternativeEndTime())
                        + " (" + interview.getTimezone() + "). Please confirm to update your schedule." + noteSuffix,
                application.getId(),
                interview.getId()
        );

        return hydrateRecruiterDtos(List.of(interview)).get(0);
    }

    // ==================== STUDENT OPERATIONS ====================

    @Transactional(readOnly = true)
    public List<StudentInterviewDto> getStudentInterviews(String studentId) {
        List<Application> studentApps = applicationRepository.findByUserId(studentId);
        if (studentApps.isEmpty()) {
            return Collections.emptyList();
        }
        List<String> appIds = studentApps.stream().map(Application::getId).collect(Collectors.toList());
        List<Interview> interviews = interviewRepository.findByApplicationIdInOrderByInterviewDateAscStartTimeAsc(appIds);
        return hydrateStudentDtos(interviews);
    }

    @Transactional(readOnly = true)
    public StudentInterviewDto getStudentInterview(String interviewId, String studentId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        verifyStudentOwnsInterview(interview, studentId);
        return hydrateStudentDtos(List.of(interview)).get(0);
    }

    @Transactional
    public StudentInterviewDto acceptInterview(String interviewId, String studentId) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyStudentOwnsInterview(interview, studentId);

        if (interview.getStatus() != InterviewStatus.PENDING_RESPONSE
                && interview.getStatus() != InterviewStatus.RESCHEDULE_REQUESTED) {
            throw new BadRequestException("This interview invitation cannot be accepted in its current state.");
        }

        LocalDateTime now = LocalDateTime.now();
        boolean confirmedAlternativeSchedule = false;

        if (interview.getStatus() == InterviewStatus.RESCHEDULE_REQUESTED) {
            List<InterviewRescheduleRequest> altProposals = rescheduleRepository.findByInterviewIdAndStatus(
                    interviewId,
                    RescheduleRequestStatus.ALTERNATIVE_PROPOSED
            );
            Optional<InterviewRescheduleRequest> openAlt = altProposals.stream()
                    .filter(r -> r.getFinalConfirmedAt() == null && r.getAlternativeDate() != null)
                    .max(Comparator.comparing(InterviewRescheduleRequest::getReviewedAt, Comparator.nullsLast(Comparator.naturalOrder())));

            if (openAlt.isPresent()) {
                InterviewRescheduleRequest altReq = openAlt.get();
                ZoneId zoneId = resolveZoneId(interview.getTimezone());
                validateDateTimeSlot(
                        altReq.getAlternativeDate(),
                        altReq.getAlternativeStartTime(),
                        altReq.getAlternativeEndTime(),
                        zoneId,
                        true
                );
                interview.setInterviewDate(altReq.getAlternativeDate());
                interview.setStartTime(altReq.getAlternativeStartTime());
                interview.setEndTime(altReq.getAlternativeEndTime());
                altReq.setFinalConfirmedAt(now);
                rescheduleRepository.save(altReq);
                confirmedAlternativeSchedule = true;
            } else {
                closePendingRescheduleRequests(interviewId, RescheduleRequestStatus.REJECTED, "Student accepted original schedule.");
            }
        }

        interview.setStatus(InterviewStatus.CONFIRMED);
        interview.setRespondedAt(now);
        interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_CONFIRMED);
        applicationRepository.save(application);

        User student = userRepository.findById(studentId).orElse(null);
        String studentName = student != null ? student.getName() : "A candidate";
        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your interview";

        notificationService.createNotification(
                interview.getRecruiterId(),
                NotificationType.INTERVIEW_ACCEPTED,
                "Interview confirmed by " + studentName,
                studentName + " confirmed \"" + interview.getTitle() + "\" scheduled for "
                        + interview.getInterviewDate() + " at " + formatTime(interview.getStartTime()) + ".",
                application.getId(),
                interview.getId()
        );

        if (confirmedAlternativeSchedule) {
            notificationService.createNotification(
                    studentId,
                    NotificationType.INTERVIEW_ACCEPTED,
                    "Updated interview schedule confirmed: " + jobTitle,
                    "Your updated schedule for \"" + interview.getTitle() + "\" is confirmed for "
                            + interview.getInterviewDate() + " at " + formatTime(interview.getStartTime()) + ".",
                    application.getId(),
                    interview.getId()
            );
        }

        return hydrateStudentDtos(List.of(interview)).get(0);
    }

    @Transactional
    public StudentInterviewDto declineInterview(
            String interviewId,
            DeclineInterviewRequest request,
            String studentId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyStudentOwnsInterview(interview, studentId);

        if (!ACTIVE_INTERVIEW_STATUSES.contains(interview.getStatus())) {
            throw new BadRequestException("Cannot decline an interview in status " + interview.getStatus() + ".");
        }

        closePendingRescheduleRequests(interviewId, RescheduleRequestStatus.REJECTED, "Student declined invitation.");

        interview.setStatus(InterviewStatus.DECLINED);
        interview.setRespondedAt(LocalDateTime.now());
        interview.setResponseReason(request.getReason().trim());
        interviewRepository.save(interview);

        restoreApplicationStatusAfterCancellationOrDecline(application);

        User student = userRepository.findById(studentId).orElse(null);
        String studentName = student != null ? student.getName() : "A candidate";

        notificationService.createNotification(
                interview.getRecruiterId(),
                NotificationType.INTERVIEW_DECLINED,
                "Interview declined by " + studentName,
                studentName + " declined \"" + interview.getTitle() + "\". Reason: " + interview.getResponseReason(),
                application.getId(),
                interview.getId()
        );

        return hydrateStudentDtos(List.of(interview)).get(0);
    }

    @Transactional
    public StudentInterviewDto requestReschedule(
            String interviewId,
            StudentRescheduleRequestDto request,
            String studentId
    ) {
        Interview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Interview not found."));
        Application application = verifyStudentOwnsInterview(interview, studentId);

        if (interview.getStatus() != InterviewStatus.PENDING_RESPONSE
                && interview.getStatus() != InterviewStatus.CONFIRMED) {
            throw new BadRequestException("Rescheduling can only be requested for pending or confirmed invitations.");
        }

        if (rescheduleRepository.existsByInterviewIdAndStatus(interviewId, RescheduleRequestStatus.PENDING)) {
            throw new BadRequestException("A reschedule request is already pending review for this interview.");
        }

        ZoneId zoneId = resolveZoneId(interview.getTimezone());
        validateDateTimeSlot(
                request.getProposedDate(),
                request.getProposedStartTime(),
                request.getProposedEndTime(),
                zoneId,
                true
        );

        InterviewRescheduleRequest rescheduleReq = new InterviewRescheduleRequest();
        rescheduleReq.setInterviewId(interviewId);
        rescheduleReq.setRequestedBy(studentId);
        rescheduleReq.setOriginalDate(interview.getInterviewDate());
        rescheduleReq.setOriginalStartTime(interview.getStartTime());
        rescheduleReq.setOriginalEndTime(interview.getEndTime());
        rescheduleReq.setProposedDate(request.getProposedDate());
        rescheduleReq.setProposedStartTime(request.getProposedStartTime());
        rescheduleReq.setProposedEndTime(request.getProposedEndTime());
        rescheduleReq.setReasonCategory(
                request.getReasonCategory() != null ? request.getReasonCategory() : RescheduleReasonCategory.OTHER
        );
        rescheduleReq.setReason(request.getReason().trim());
        rescheduleReq.setAdditionalMessage(trimOrNull(request.getAdditionalMessage()));
        rescheduleReq.setStatus(RescheduleRequestStatus.PENDING);
        rescheduleRepository.save(rescheduleReq);

        // Keep original date/time untouched! Only mark status RESCHEDULE_REQUESTED.
        interview.setStatus(InterviewStatus.RESCHEDULE_REQUESTED);
        interview.setRespondedAt(LocalDateTime.now());
        interviewRepository.save(interview);

        application.setStatus(ApplicationStatus.INTERVIEW_SCHEDULED);
        applicationRepository.save(application);

        User student = userRepository.findById(studentId).orElse(null);
        String studentName = student != null ? student.getName() : "A candidate";
        Job job = jobRepository.findById(application.getJobId()).orElse(null);
        String jobTitle = job != null ? job.getTitle() : "your interview";

        notificationService.createNotification(
                interview.getRecruiterId(),
                NotificationType.RESCHEDULE_REQUESTED,
                "Reschedule requested by " + studentName,
                studentName + " requested postponement (" + rescheduleReq.getReasonCategory() + ") to "
                        + request.getProposedDate() + " (" + formatTime(request.getProposedStartTime())
                        + "-" + formatTime(request.getProposedEndTime()) + ") for \"" + interview.getTitle() + "\".",
                application.getId(),
                interview.getId()
        );

        notificationService.createNotification(
                studentId,
                NotificationType.RESCHEDULE_REQUESTED,
                "Reschedule request submitted: " + jobTitle,
                "Your postponement request for \"" + interview.getTitle() + "\" ("
                        + request.getProposedDate() + " " + formatTime(request.getProposedStartTime()) + "-"
                        + formatTime(request.getProposedEndTime()) + ") was submitted. Original schedule ("
                        + interview.getInterviewDate() + " at " + formatTime(interview.getStartTime())
                        + ") remains unchanged pending recruiter review.",
                application.getId(),
                interview.getId()
        );

        return hydrateStudentDtos(List.of(interview)).get(0);
    }

    // ==================== VALIDATION & OWNERSHIP HELPERS ====================

    private void verifyRecruiterOwnsJob(Job job, String recruiterId) {
        if (job.getPostedBy() == null || !job.getPostedBy().equals(recruiterId)) {
            throw new ForbiddenException("You do not have permission to manage interviews for this job.");
        }
    }

    private Application verifyRecruiterOwnsInterview(Interview interview, String recruiterId) {
        Application application = applicationRepository.findById(interview.getApplicationId())
                .orElseThrow(() -> new ResourceNotFoundException("Associated application not found."));

        Job job = jobRepository.findById(application.getJobId())
                .orElseThrow(() -> new ResourceNotFoundException("Associated job not found."));

        if (!interview.getRecruiterId().equals(recruiterId) || job.getPostedBy() == null || !job.getPostedBy().equals(recruiterId)) {
            throw new ForbiddenException("You do not have permission to access or modify this interview.");
        }
        return application;
    }

    private Application verifyStudentOwnsInterview(Interview interview, String studentId) {
        Application application = applicationRepository.findById(interview.getApplicationId())
                .orElseThrow(() -> new ResourceNotFoundException("Associated application not found."));

        if (!application.getUserId().equals(studentId)) {
            throw new ForbiddenException("You do not have permission to access this interview.");
        }
        return application;
    }

    private ZoneId resolveZoneId(String rawTimezone) {
        String tz = (rawTimezone == null || rawTimezone.isBlank()) ? "Asia/Kolkata" : rawTimezone.trim();
        try {
            return ZoneId.of(tz);
        } catch (DateTimeException e) {
            throw new BadRequestException("Invalid timezone: " + tz);
        }
    }

    private void validateDateTimeSlot(
            LocalDate date,
            LocalTime startTime,
            LocalTime endTime,
            ZoneId zoneId,
            boolean requireFuture
    ) {
        if (date == null || startTime == null || endTime == null) {
            throw new BadRequestException("Interview date, start time, and end time are required.");
        }
        if (!endTime.isAfter(startTime)) {
            throw new BadRequestException("End time must be after start time.");
        }
        if (requireFuture) {
            ZonedDateTime startZoned = ZonedDateTime.of(date, startTime, zoneId);
            if (startZoned.isBefore(ZonedDateTime.now(zoneId))) {
                throw new BadRequestException("Interview date and time cannot be in the past.");
            }
        }
    }

    private LocationSpec validateModeAndLocation(InterviewMode mode, String rawMeetingUrl, String rawVenue) {
        if (mode == null) {
            throw new BadRequestException("Interview mode is required.");
        }
        if (mode == InterviewMode.ONLINE) {
            String url = trimOrNull(rawMeetingUrl);
            if (url == null || !isValidHttpUrl(url)) {
                throw new BadRequestException("Online interviews require a valid http:// or https:// meeting URL.");
            }
            return new LocationSpec(url, null);
        } else {
            String venue = trimOrNull(rawVenue);
            if (venue == null) {
                throw new BadRequestException("Offline interviews require a venue or address.");
            }
            return new LocationSpec(null, venue);
        }
    }

    private static boolean isValidHttpUrl(String url) {
        try {
            URI uri = URI.create(url);
            String scheme = uri.getScheme();
            return scheme != null
                    && ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
                    && uri.getHost() != null
                    && !uri.getHost().isBlank();
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private void closePendingRescheduleRequests(String interviewId, RescheduleRequestStatus targetStatus, String note) {
        List<InterviewRescheduleRequest> pending = rescheduleRepository.findByInterviewIdAndStatus(
                interviewId,
                RescheduleRequestStatus.PENDING
        );
        if (pending.isEmpty()) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        for (InterviewRescheduleRequest r : pending) {
            r.setStatus(targetStatus);
            r.setReviewedAt(now);
            r.setReviewerNote(note);
        }
        rescheduleRepository.saveAll(pending);
    }

    private void restoreApplicationStatusAfterCancellationOrDecline(Application application) {
        if (application.getStatus() == ApplicationStatus.SELECTED
                || application.getStatus() == ApplicationStatus.REJECTED
                || application.getStatus() == ApplicationStatus.WITHDRAWN) {
            return;
        }
        List<Interview> allRounds = interviewRepository.findByApplicationIdOrderByRoundNumberAsc(application.getId());
        boolean hasCompletedRound = allRounds.stream().anyMatch(i -> i.getStatus() == InterviewStatus.COMPLETED);
        application.setStatus(hasCompletedRound ? ApplicationStatus.INTERVIEW_COMPLETED : ApplicationStatus.SHORTLISTED);
        applicationRepository.save(application);
    }

    // ==================== HYDRATION & MAPPING ====================

    private List<RecruiterInterviewDto> hydrateRecruiterDtos(List<Interview> interviews) {
        if (interviews.isEmpty()) {
            return Collections.emptyList();
        }

        List<String> interviewIds = interviews.stream().map(Interview::getId).toList();
        List<String> appIds = interviews.stream().map(Interview::getApplicationId).distinct().toList();

        Map<String, Application> appMap = applicationRepository.findAllById(appIds).stream()
                .collect(Collectors.toMap(Application::getId, a -> a));

        List<String> jobIds = appMap.values().stream().map(Application::getJobId).distinct().toList();
        Map<String, Job> jobMap = jobRepository.findAllById(jobIds).stream()
                .collect(Collectors.toMap(Job::getId, j -> j));

        List<String> studentIds = appMap.values().stream().map(Application::getUserId).distinct().toList();
        Map<String, User> studentMap = userRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        Map<String, ResumeDto> resumeMap = resumeService.getResumesByUserIds(studentIds);
        Map<String, StudentProfileDto> profileMap = new HashMap<>();
        for (String sid : studentIds) {
            profileMap.put(sid, profileService.getProfileByUserId(sid));
        }

        Map<String, List<InterviewRescheduleRequestDto>> rescheduleMap = rescheduleRepository
                .findByInterviewIdInOrderByCreatedAtDesc(interviewIds).stream()
                .collect(Collectors.groupingBy(
                        InterviewRescheduleRequest::getInterviewId,
                        Collectors.mapping(this::toRescheduleDto, Collectors.toList())
                ));

        Map<String, InterviewFeedbackDto> feedbackMap = feedbackRepository
                .findByInterviewIdIn(interviewIds).stream()
                .collect(Collectors.toMap(InterviewFeedback::getInterviewId, this::toFeedbackDto, (a, b) -> a));

        return interviews.stream().map(interview -> {
            Application app = appMap.get(interview.getApplicationId());
            Job job = app != null ? jobMap.get(app.getJobId()) : null;
            User student = app != null ? studentMap.get(app.getUserId()) : null;

            RecruiterInterviewDto dto = new RecruiterInterviewDto();
            dto.setId(interview.getId());
            dto.setApplicationId(interview.getApplicationId());
            dto.setApplicationStatus(app != null ? app.getStatus() : null);
            dto.setJobId(job != null ? job.getId() : null);
            dto.setJobTitle(job != null ? job.getTitle() : "Role unavailable");
            dto.setCompany(job != null ? job.getCompany() : "");
            dto.setStudentId(student != null ? student.getId() : (app != null ? app.getUserId() : null));
            dto.setStudentName(student != null ? student.getName() : "Unknown Student");
            dto.setStudentEmail(student != null ? student.getEmail() : "");
            if (student != null) {
                dto.setStudentProfile(profileMap.get(student.getId()));
                dto.setStudentResume(resumeMap.get(student.getId()));
            }
            dto.setRoundNumber(interview.getRoundNumber() != null ? interview.getRoundNumber() : 1);
            dto.setTitle(interview.getTitle());
            dto.setInterviewDate(interview.getInterviewDate().toString());
            dto.setStartTime(formatTime(interview.getStartTime()));
            dto.setEndTime(formatTime(interview.getEndTime()));
            dto.setTimezone(interview.getTimezone());
            dto.setInterviewMode(interview.getInterviewMode());
            dto.setMeetingUrl(interview.getMeetingUrl());
            dto.setVenue(interview.getVenue());
            dto.setInterviewRound(interview.getInterviewRound());
            dto.setInstructions(interview.getInstructions());
            dto.setStatus(interview.getStatus());
            dto.setResponseReason(interview.getResponseReason());
            dto.setCreatedAt(formatDateTime(interview.getCreatedAt()));
            dto.setRespondedAt(formatDateTime(interview.getRespondedAt()));
            dto.setCompletedAt(formatDateTime(interview.getCompletedAt()));
            dto.setCancelledAt(formatDateTime(interview.getCancelledAt()));
            dto.setRescheduleRequests(rescheduleMap.getOrDefault(interview.getId(), Collections.emptyList()));
            dto.setFeedback(feedbackMap.get(interview.getId()));
            return dto;
        }).collect(Collectors.toList());
    }

    private List<StudentInterviewDto> hydrateStudentDtos(List<Interview> interviews) {
        if (interviews.isEmpty()) {
            return Collections.emptyList();
        }

        List<String> interviewIds = interviews.stream().map(Interview::getId).toList();
        List<String> appIds = interviews.stream().map(Interview::getApplicationId).distinct().toList();
        List<String> recruiterIds = interviews.stream().map(Interview::getRecruiterId).distinct().toList();

        Map<String, Application> appMap = applicationRepository.findAllById(appIds).stream()
                .collect(Collectors.toMap(Application::getId, a -> a));

        List<String> jobIds = appMap.values().stream().map(Application::getJobId).distinct().toList();
        Map<String, Job> jobMap = jobRepository.findAllById(jobIds).stream()
                .collect(Collectors.toMap(Job::getId, j -> j));

        Map<String, User> recruiterMap = userRepository.findAllById(recruiterIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        Map<String, List<InterviewRescheduleRequestDto>> rescheduleMap = rescheduleRepository
                .findByInterviewIdInOrderByCreatedAtDesc(interviewIds).stream()
                .collect(Collectors.groupingBy(
                        InterviewRescheduleRequest::getInterviewId,
                        Collectors.mapping(this::toRescheduleDto, Collectors.toList())
                ));

        // Explicitly map to StudentInterviewFeedbackDto (NEVER exposes interviewerNotes)
        Map<String, StudentInterviewFeedbackDto> feedbackMap = feedbackRepository
                .findByInterviewIdIn(interviewIds).stream()
                .collect(Collectors.toMap(
                        InterviewFeedback::getInterviewId,
                        this::toStudentFeedbackDto,
                        (a, b) -> a
                ));

        return interviews.stream().map(interview -> {
            Application app = appMap.get(interview.getApplicationId());
            Job job = app != null ? jobMap.get(app.getJobId()) : null;
            User recruiter = recruiterMap.get(interview.getRecruiterId());

            StudentInterviewDto dto = new StudentInterviewDto();
            dto.setId(interview.getId());
            dto.setApplicationId(interview.getApplicationId());
            dto.setApplicationStatus(app != null ? app.getStatus() : null);
            dto.setJobId(job != null ? job.getId() : null);
            dto.setJobTitle(job != null ? job.getTitle() : "Role unavailable");
            dto.setCompany(job != null ? job.getCompany() : "");
            dto.setJobLocation(job != null ? job.getLocation() : "");
            dto.setRecruiterName(recruiter != null ? recruiter.getName() : "Recruiter");
            dto.setRecruiterEmail(recruiter != null ? recruiter.getEmail() : "");
            dto.setRoundNumber(interview.getRoundNumber() != null ? interview.getRoundNumber() : 1);
            dto.setTitle(interview.getTitle());
            dto.setInterviewDate(interview.getInterviewDate().toString());
            dto.setStartTime(formatTime(interview.getStartTime()));
            dto.setEndTime(formatTime(interview.getEndTime()));
            dto.setTimezone(interview.getTimezone());
            dto.setInterviewMode(interview.getInterviewMode());
            dto.setMeetingUrl(interview.getMeetingUrl());
            dto.setVenue(interview.getVenue());
            dto.setInterviewRound(interview.getInterviewRound());
            dto.setInstructions(interview.getInstructions());
            dto.setStatus(interview.getStatus());
            dto.setResponseReason(interview.getResponseReason());
            dto.setCreatedAt(formatDateTime(interview.getCreatedAt()));
            dto.setRespondedAt(formatDateTime(interview.getRespondedAt()));
            dto.setCompletedAt(formatDateTime(interview.getCompletedAt()));
            dto.setCancelledAt(formatDateTime(interview.getCancelledAt()));
            dto.setRescheduleRequests(rescheduleMap.getOrDefault(interview.getId(), Collections.emptyList()));
            if (interview.getStatus() == InterviewStatus.COMPLETED) {
                dto.setFeedback(feedbackMap.get(interview.getId()));
            }
            return dto;
        }).collect(Collectors.toList());
    }

    private InterviewRescheduleRequestDto toRescheduleDto(InterviewRescheduleRequest req) {
        return new InterviewRescheduleRequestDto(
                req.getId(),
                req.getInterviewId(),
                req.getOriginalDate() != null ? req.getOriginalDate().toString() : null,
                formatTime(req.getOriginalStartTime()),
                formatTime(req.getOriginalEndTime()),
                req.getProposedDate().toString(),
                formatTime(req.getProposedStartTime()),
                formatTime(req.getProposedEndTime()),
                req.getAlternativeDate() != null ? req.getAlternativeDate().toString() : null,
                formatTime(req.getAlternativeStartTime()),
                formatTime(req.getAlternativeEndTime()),
                req.getReasonCategory() != null ? req.getReasonCategory() : RescheduleReasonCategory.OTHER,
                req.getReason(),
                req.getAdditionalMessage(),
                req.getStatus(),
                req.getReviewerNote(),
                formatDateTime(req.getCreatedAt()),
                formatDateTime(req.getReviewedAt()),
                formatDateTime(req.getFinalConfirmedAt())
        );
    }

    private InterviewFeedbackDto toFeedbackDto(InterviewFeedback fb) {
        return new InterviewFeedbackDto(
                fb.getId(),
                fb.getInterviewId(),
                fb.getTechnicalRating(),
                fb.getCommunicationRating(),
                fb.getProblemSolvingRating(),
                fb.getOverallRating(),
                fb.getStrengths(),
                fb.getImprovementAreas(),
                fb.getInterviewerNotes(),
                fb.getRecommendation(),
                formatDateTime(fb.getCreatedAt()),
                formatDateTime(fb.getUpdatedAt())
        );
    }

    private StudentInterviewFeedbackDto toStudentFeedbackDto(InterviewFeedback fb) {
        return new StudentInterviewFeedbackDto(
                fb.getOverallRating(),
                fb.getStrengths(),
                fb.getImprovementAreas(),
                fb.getRecommendation()
        );
    }

    private static String formatTime(LocalTime time) {
        return time != null ? time.format(DateTimeFormatter.ofPattern("HH:mm")) : null;
    }

    private static String formatDateTime(LocalDateTime dt) {
        return dt != null ? dt.format(DateTimeFormatter.ISO_DATE_TIME) : null;
    }

    private static String trimOrNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private record LocationSpec(String meetingUrl, String venue) {
    }
}

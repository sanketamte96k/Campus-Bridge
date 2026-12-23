package com.campusbridge.backend.controller;

import com.campusbridge.backend.dto.*;
import com.campusbridge.backend.entity.Application;
import com.campusbridge.backend.entity.EligibilityRuleEmbeddable;
import com.campusbridge.backend.entity.Job;
import com.campusbridge.backend.enums.*;
import com.campusbridge.backend.repository.ApplicationRepository;
import com.campusbridge.backend.repository.JobRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Interview & Notification Controller Integration Tests")
class InterviewControllerIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private MockMvc mockMvc;

    private String studentToken;
    private String studentId;
    private String secondStudentToken;
    private String recruiterToken;
    private String recruiterId;
    private String secondRecruiterToken;

    @BeforeEach
    void setUp() throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        AuthResponse stuAuth = login("student@campusbridge.edu", "Password123!");
        studentToken = "Bearer " + stuAuth.getToken();
        studentId = stuAuth.getId();

        AuthResponse recAuth = login("recruiter@campusbridge.edu", "Password123!");
        recruiterToken = "Bearer " + recAuth.getToken();
        recruiterId = recAuth.getId();

        AuthResponse stu2 = registerUnique("Second Student", Role.STUDENT);
        secondStudentToken = "Bearer " + stu2.getToken();

        AuthResponse rec2 = registerUnique("Second Recruiter", Role.RECRUITER);
        secondRecruiterToken = "Bearer " + rec2.getToken();
    }

    private AuthResponse login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readValue(result.getResponse().getContentAsString(), AuthResponse.class);
    }

    private AuthResponse registerUnique(String name, Role role) throws Exception {
        String email = "int_" + UUID.randomUUID().toString().substring(0, 8) + "@campusbridge.edu";
        RegisterRequest req = new RegisterRequest(name, email, "Password123!", role);
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readValue(result.getResponse().getContentAsString(), AuthResponse.class);
    }

    private Application createShortlistedApplication() {
        Job job = new Job(
                "Interview Integration Role",
                "Cloudmesh",
                "Pune",
                12.0,
                LocalDate.now().plusDays(15),
                "Distributed Java services",
                new EligibilityRuleEmbeddable(List.of(Branch.CS), new BigDecimal("7.00"), 0, List.of("Java")),
                recruiterId
        );
        Job savedJob = jobRepository.save(job);
        Application app = new Application(savedJob.getId(), studentId, ApplicationStatus.SHORTLISTED);
        return applicationRepository.save(app);
    }

    @Test
    @DisplayName("Unauthenticated requests return 401 on interview and notification endpoints")
    void shouldRejectUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/recruiter/interviews"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/student/interviews"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Full multi-round interview lifecycle: schedule -> reschedule request -> approve -> complete -> further round -> round 2 -> select, while keeping private notes hidden from student")
    void shouldExecuteCompleteMultiRoundInterviewLifecycle() throws Exception {
        Application app = createShortlistedApplication();

        // Direct SHORTLISTED -> SELECTED via PATCH status must be blocked
        mockMvc.perform(patch("/api/applications/{id}/status", app.getId())
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SELECTED"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("interview workflow")));

        // 1. Schedule Round 1
        ScheduleInterviewRequest r1Req = new ScheduleInterviewRequest();
        r1Req.setTitle("Round 1 Coding");
        r1Req.setInterviewDate(LocalDate.now().plusDays(2));
        r1Req.setStartTime(LocalTime.of(10, 0));
        r1Req.setEndTime(LocalTime.of(11, 0));
        r1Req.setTimezone("Asia/Kolkata");
        r1Req.setInterviewMode(InterviewMode.ONLINE);
        r1Req.setMeetingUrl("https://meet.google.com/round-one");
        r1Req.setInterviewRound(InterviewRound.CODING);
        r1Req.setInstructions("Have your IDE ready.");

        MvcResult scheduleRes = mockMvc.perform(post("/api/recruiter/applications/{appId}/interviews", app.getId())
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r1Req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_RESPONSE"))
                .andExpect(jsonPath("$.applicationStatus").value("INTERVIEW_SCHEDULED"))
                .andExpect(jsonPath("$.roundNumber").value(1))
                .andReturn();

        JsonNode r1Json = objectMapper.readTree(scheduleRes.getResponse().getContentAsString());
        String r1Id = r1Json.get("id").asText();

        // 2. Ownership check: other recruiter and other student blocked with 403
        mockMvc.perform(get("/api/recruiter/interviews/{id}", r1Id)
                        .header("Authorization", secondRecruiterToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/student/interviews/{id}", r1Id)
                        .header("Authorization", secondStudentToken))
                .andExpect(status().isForbidden());

        // 3. Student requests reschedule (date stays original while RESCHEDULE_REQUESTED)
        StudentRescheduleRequestDto reschedReq = new StudentRescheduleRequestDto();
        reschedReq.setProposedDate(LocalDate.now().plusDays(4));
        reschedReq.setProposedStartTime(LocalTime.of(15, 0));
        reschedReq.setProposedEndTime(LocalTime.of(16, 0));
        reschedReq.setReason("Semester practical exam overlap");

        MvcResult reschedRes = mockMvc.perform(post("/api/student/interviews/{id}/reschedule-request", r1Id)
                        .header("Authorization", studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reschedReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESCHEDULE_REQUESTED"))
                .andExpect(jsonPath("$.interviewDate").value(r1Req.getInterviewDate().toString()))
                .andReturn();

        String reschedReqId = objectMapper.readTree(reschedRes.getResponse().getContentAsString())
                .get("rescheduleRequests").get(0).get("id").asText();

        // 4. Recruiter approves reschedule -> confirmed with proposed slot
        mockMvc.perform(post("/api/recruiter/interviews/{id}/reschedule-requests/{reqId}/approve", r1Id, reschedReqId)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewerNote", "Approved"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.applicationStatus").value("INTERVIEW_CONFIRMED"))
                .andExpect(jsonPath("$.interviewDate").value(reschedReq.getProposedDate().toString()));

        // 5. Complete Round 1
        mockMvc.perform(post("/api/recruiter/interviews/{id}/complete", r1Id)
                        .header("Authorization", recruiterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.applicationStatus").value("INTERVIEW_COMPLETED"));

        // 6. Submit Round 1 feedback with FURTHER_ROUND and private interviewerNotes
        InterviewFeedbackRequest fb1 = new InterviewFeedbackRequest();
        fb1.setTechnicalRating(4);
        fb1.setCommunicationRating(4);
        fb1.setProblemSolvingRating(5);
        fb1.setOverallRating(4);
        fb1.setStrengths("Strong algorithms");
        fb1.setImprovementAreas("System design depth");
        fb1.setInterviewerNotes("PRIVATE RECRUITER NOTE: check salary expectation next round");
        fb1.setRecommendation(InterviewRecommendation.FURTHER_ROUND);

        mockMvc.perform(post("/api/recruiter/interviews/{id}/feedback", r1Id)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fb1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedback.interviewerNotes").value("PRIVATE RECRUITER NOTE: check salary expectation next round"))
                .andExpect(jsonPath("$.applicationStatus").value("INTERVIEW_COMPLETED"));

        // Verify student NEVER sees private interviewerNotes
        MvcResult studentViewRes = mockMvc.perform(get("/api/student/interviews/{id}", r1Id)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedback.overallRating").value(4))
                .andExpect(jsonPath("$.feedback.recommendation").value("FURTHER_ROUND"))
                .andReturn();
        assertFalse(studentViewRes.getResponse().getContentAsString().contains("PRIVATE RECRUITER NOTE"));
        assertFalse(studentViewRes.getResponse().getContentAsString().contains("interviewerNotes"));

        // 7. Schedule Round 2 (Offline) -> preserves Round 1!
        ScheduleInterviewRequest r2Req = new ScheduleInterviewRequest();
        r2Req.setTitle("Round 2 Final Panel");
        r2Req.setInterviewDate(LocalDate.now().plusDays(6));
        r2Req.setStartTime(LocalTime.of(11, 0));
        r2Req.setEndTime(LocalTime.of(12, 0));
        r2Req.setTimezone("Asia/Kolkata");
        r2Req.setInterviewMode(InterviewMode.OFFLINE);
        r2Req.setVenue("Cloudmesh Pune Office, Floor 4");
        r2Req.setInterviewRound(InterviewRound.MANAGERIAL);

        MvcResult r2Res = mockMvc.perform(post("/api/recruiter/applications/{appId}/interviews", app.getId())
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r2Req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roundNumber").value(2))
                .andReturn();
        String r2Id = objectMapper.readTree(r2Res.getResponse().getContentAsString()).get("id").asText();

        // Student accepts Round 2
        mockMvc.perform(post("/api/student/interviews/{id}/accept", r2Id)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        // Complete Round 2 & Submit SELECTED decision
        mockMvc.perform(post("/api/recruiter/interviews/{id}/complete", r2Id)
                        .header("Authorization", recruiterToken))
                .andExpect(status().isOk());

        InterviewFeedbackRequest fb2 = new InterviewFeedbackRequest();
        fb2.setTechnicalRating(5);
        fb2.setCommunicationRating(5);
        fb2.setProblemSolvingRating(5);
        fb2.setOverallRating(5);
        fb2.setStrengths("Excellent architecture");
        fb2.setRecommendation(InterviewRecommendation.SELECTED);

        mockMvc.perform(post("/api/recruiter/interviews/{id}/feedback", r2Id)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fb2)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationStatus").value("SELECTED"));

        // Verify notifications exist for student and unread count works
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").isNumber());

        MvcResult notifRes = mockMvc.perform(get("/api/notifications")
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode notifArray = objectMapper.readTree(notifRes.getResponse().getContentAsString());
        assertTrue(notifArray.size() >= 1);
        String firstNotifId = notifArray.get(0).get("id").asText();

        // Another student cannot mark this student's notification read
        mockMvc.perform(patch("/api/notifications/{id}/read", firstNotifId)
                        .header("Authorization", secondStudentToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/notifications/{id}/read", firstNotifId)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));
    }

    @Test
    @DisplayName("Recruiter can reschedule, cancel, and handle student decline cleanly")
    void shouldHandleRecruiterRescheduleCancelAndStudentDecline() throws Exception {
        Application app = createShortlistedApplication();

        ScheduleInterviewRequest req = new ScheduleInterviewRequest();
        req.setTitle("Initial Tech");
        req.setInterviewDate(LocalDate.now().plusDays(3));
        req.setStartTime(LocalTime.of(11, 0));
        req.setEndTime(LocalTime.of(12, 0));
        req.setInterviewMode(InterviewMode.ONLINE);
        req.setMeetingUrl("https://meet.google.com/tech-1");
        req.setInterviewRound(InterviewRound.TECHNICAL);

        MvcResult res = mockMvc.perform(post("/api/recruiter/applications/{appId}/interviews", app.getId())
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        String interviewId = objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText();

        // Recruiter reschedules
        RescheduleInterviewRequest reschedule = new RescheduleInterviewRequest();
        reschedule.setInterviewDate(LocalDate.now().plusDays(5));
        reschedule.setStartTime(LocalTime.of(14, 0));
        reschedule.setEndTime(LocalTime.of(15, 0));
        reschedule.setInterviewMode(InterviewMode.ONLINE);
        reschedule.setMeetingUrl("https://meet.google.com/tech-2");

        mockMvc.perform(put("/api/recruiter/interviews/{id}/reschedule", interviewId)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reschedule)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_RESPONSE"));

        // Student declines with reason
        mockMvc.perform(post("/api/student/interviews/{id}/decline", interviewId)
                        .header("Authorization", studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Accepted another offer"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DECLINED"))
                .andExpect(jsonPath("$.applicationStatus").value("SHORTLISTED"));

        // Cancelling an already declined interview fails with 400
        mockMvc.perform(post("/api/recruiter/interviews/{id}/cancel", interviewId)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "No longer needed"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Supports student emergency postponement from CONFIRMED state, prevents duplicates, and audits rejection & alternative proposal")
    void shouldHandleEmergencyPostponementRejectionAndAlternativeProposal() throws Exception {
        Application app = createShortlistedApplication();

        ScheduleInterviewRequest scheduleReq = new ScheduleInterviewRequest();
        scheduleReq.setTitle("Technical Interview");
        LocalDate originalDate = LocalDate.now().plusDays(4);
        scheduleReq.setInterviewDate(originalDate);
        scheduleReq.setStartTime(LocalTime.of(10, 0));
        scheduleReq.setEndTime(LocalTime.of(11, 0));
        scheduleReq.setTimezone("Asia/Kolkata");
        scheduleReq.setInterviewMode(InterviewMode.ONLINE);
        scheduleReq.setMeetingUrl("https://meet.google.com/emergency-test");
        scheduleReq.setInterviewRound(InterviewRound.TECHNICAL);

        MvcResult scheduleRes = mockMvc.perform(post("/api/recruiter/applications/{appId}/interviews", app.getId())
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(scheduleReq)))
                .andExpect(status().isCreated())
                .andReturn();
        String interviewId = objectMapper.readTree(scheduleRes.getResponse().getContentAsString()).get("id").asText();

        // Student accepts first -> CONFIRMED (Upcoming interview)
        mockMvc.perform(post("/api/student/interviews/{id}/accept", interviewId)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        // Invalid reschedule (blank reason) rejected with 400
        StudentRescheduleRequestDto missingReason = new StudentRescheduleRequestDto();
        missingReason.setProposedDate(LocalDate.now().plusDays(6));
        missingReason.setProposedStartTime(LocalTime.of(14, 0));
        missingReason.setProposedEndTime(LocalTime.of(15, 0));
        missingReason.setReasonCategory(RescheduleReasonCategory.EMERGENCY);
        missingReason.setReason("   ");

        mockMvc.perform(post("/api/student/interviews/{id}/reschedule-request", interviewId)
                        .header("Authorization", studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingReason)))
                .andExpect(status().isBadRequest());

        // Valid emergency postponement from CONFIRMED interview
        StudentRescheduleRequestDto emergencyReq = new StudentRescheduleRequestDto();
        emergencyReq.setProposedDate(LocalDate.now().plusDays(6));
        emergencyReq.setProposedStartTime(LocalTime.of(14, 0));
        emergencyReq.setProposedEndTime(LocalTime.of(15, 0));
        emergencyReq.setReasonCategory(RescheduleReasonCategory.MEDICAL);
        emergencyReq.setReason("Unexpected fever; requesting shift by two days.");
        emergencyReq.setAdditionalMessage("Afternoon slot works best.");

        MvcResult postReqRes = mockMvc.perform(post("/api/student/interviews/{id}/reschedule-request", interviewId)
                        .header("Authorization", studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emergencyReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESCHEDULE_REQUESTED"))
                .andExpect(jsonPath("$.interviewDate").value(originalDate.toString()))
                .andExpect(jsonPath("$.rescheduleRequests[0].reasonCategory").value("MEDICAL"))
                .andExpect(jsonPath("$.rescheduleRequests[0].originalDate").value(originalDate.toString()))
                .andExpect(jsonPath("$.rescheduleRequests[0].additionalMessage").value("Afternoon slot works best."))
                .andReturn();
        String req1Id = objectMapper.readTree(postReqRes.getResponse().getContentAsString())
                .get("rescheduleRequests").get(0).get("id").asText();

        // Duplicate pending request prevented with 400
        mockMvc.perform(post("/api/student/interviews/{id}/reschedule-request", interviewId)
                        .header("Authorization", studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emergencyReq)))
                .andExpect(status().isBadRequest());

        // Other recruiter cannot reject with 403
        mockMvc.perform(post("/api/recruiter/interviews/{id}/reschedule-requests/{reqId}/reject", interviewId, req1Id)
                        .header("Authorization", secondRecruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewerNote", "Unauthorized"))))
                .andExpect(status().isForbidden());

        // Recruiter rejects -> original date preserved, request history kept
        mockMvc.perform(post("/api/recruiter/interviews/{id}/reschedule-requests/{reqId}/reject", interviewId, req1Id)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewerNote", "Cannot move to Day 6"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_RESPONSE"))
                .andExpect(jsonPath("$.interviewDate").value(originalDate.toString()))
                .andExpect(jsonPath("$.rescheduleRequests[0].status").value("REJECTED"))
                .andExpect(jsonPath("$.rescheduleRequests[0].reviewerNote").value("Cannot move to Day 6"));

        // Student submits a second request, recruiter proposes an alternative date (keeps original date until student confirms!)
        emergencyReq.setReasonCategory(RescheduleReasonCategory.FAMILY);
        emergencyReq.setReason("Family commitment on original morning.");
        MvcResult secondPostRes = mockMvc.perform(post("/api/student/interviews/{id}/reschedule-request", interviewId)
                        .header("Authorization", studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emergencyReq)))
                .andExpect(status().isOk())
                .andReturn();
        String req2Id = objectMapper.readTree(secondPostRes.getResponse().getContentAsString())
                .get("rescheduleRequests").get(0).get("id").asText();

        ProposeAlternativeRequestDto altProposal = new ProposeAlternativeRequestDto();
        LocalDate altDate = LocalDate.now().plusDays(8);
        altProposal.setAlternativeDate(altDate);
        altProposal.setAlternativeStartTime(LocalTime.of(16, 0));
        altProposal.setAlternativeEndTime(LocalTime.of(17, 0));
        altProposal.setReviewerNote("Proposing alternative evening slot.");

        mockMvc.perform(post("/api/recruiter/interviews/{id}/reschedule-requests/{reqId}/propose-alternative", interviewId, req2Id)
                        .header("Authorization", recruiterToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(altProposal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESCHEDULE_REQUESTED"))
                .andExpect(jsonPath("$.interviewDate").value(originalDate.toString()))
                .andExpect(jsonPath("$.rescheduleRequests.length()").value(2))
                .andExpect(jsonPath("$.rescheduleRequests[0].status").value("ALTERNATIVE_PROPOSED"))
                .andExpect(jsonPath("$.rescheduleRequests[0].alternativeDate").value(altDate.toString()));

        // Student confirms the alternative slot -> interview date updates and CONFIRMED
        mockMvc.perform(post("/api/student/interviews/{id}/accept", interviewId)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.interviewDate").value(altDate.toString()))
                .andExpect(jsonPath("$.applicationStatus").value("INTERVIEW_CONFIRMED"))
                .andExpect(jsonPath("$.rescheduleRequests[0].finalConfirmedAt").isNotEmpty());

        // Verify student received notifications for submission, rejection, alternative proposal, and confirmation
        MvcResult notifRes = mockMvc.perform(get("/api/notifications")
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andReturn();
        String notifBody = notifRes.getResponse().getContentAsString();
        assertTrue(notifBody.contains("RESCHEDULE_REQUESTED"));
        assertTrue(notifBody.contains("RESCHEDULE_REJECTED"));
        assertTrue(notifBody.contains("RESCHEDULE_ALTERNATIVE_PROPOSED"));
        assertTrue(notifBody.contains("INTERVIEW_ACCEPTED"));
    }
}

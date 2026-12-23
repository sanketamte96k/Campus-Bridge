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
}

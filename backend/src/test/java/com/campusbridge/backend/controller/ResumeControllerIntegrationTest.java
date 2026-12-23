package com.campusbridge.backend.controller;

import com.campusbridge.backend.dto.ApplicationDto;
import com.campusbridge.backend.dto.AuthResponse;
import com.campusbridge.backend.dto.JobDto;
import com.campusbridge.backend.dto.LoginRequest;
import com.campusbridge.backend.dto.RegisterRequest;
import com.campusbridge.backend.entity.Application;
import com.campusbridge.backend.entity.EligibilityRuleEmbeddable;
import com.campusbridge.backend.entity.Job;
import com.campusbridge.backend.entity.StudentProfile;
import com.campusbridge.backend.enums.ApplicationStatus;
import com.campusbridge.backend.enums.Branch;
import com.campusbridge.backend.enums.Role;
import com.campusbridge.backend.repository.ApplicationRepository;
import com.campusbridge.backend.repository.JobRepository;
import com.campusbridge.backend.repository.StudentProfileRepository;
import com.campusbridge.backend.repository.UserRepository;
import com.campusbridge.backend.service.ResumeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Resume Controller & Security Integration Tests")
class ResumeControllerIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private StudentProfileRepository profileRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ResumeService resumeService;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private MockMvc mockMvc;

    private String studentToken;
    private String studentUserId;
    private String recruiterToken;
    private String recruiterUserId;
    private String secondRecruiterToken;
    private String secondStudentToken;

    @BeforeEach
    void setUp() throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        AuthResponse studentAuth = login("student@campusbridge.edu", "Password123!");
        studentToken = "Bearer " + studentAuth.getToken();
        studentUserId = studentAuth.getId();

        AuthResponse recruiterAuth = login("recruiter@campusbridge.edu", "Password123!");
        recruiterToken = "Bearer " + recruiterAuth.getToken();
        recruiterUserId = recruiterAuth.getId();

        AuthResponse rec2 = registerUnique("Other Recruiter", Role.RECRUITER);
        secondRecruiterToken = "Bearer " + rec2.getToken();

        AuthResponse stu2 = registerUnique("Other Student", Role.STUDENT);
        secondStudentToken = "Bearer " + stu2.getToken();

        // Ensure clean state for demo student's resume before each test
        if (resumeService.getMyResume(studentUserId).isPresent()) {
            resumeService.deleteMyResume(studentUserId);
        }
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
        String email = "resume_" + UUID.randomUUID().toString().substring(0, 8) + "@campusbridge.edu";
        RegisterRequest req = new RegisterRequest(name, email, "Password123!", role);
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readValue(result.getResponse().getContentAsString(), AuthResponse.class);
    }

    private byte[] samplePdf() {
        return ("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF").getBytes(StandardCharsets.US_ASCII);
    }

    @Test
    @DisplayName("Unauthenticated requests to student and recruiter resume endpoints return 401")
    void shouldRejectUnauthenticatedAccess() throws Exception {
        mockMvc.perform(get("/api/student/resume"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/student/resume/download"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/student/resume"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/recruiter/applications/some-app-id/resume/download"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Student can upload, view metadata, replace, download, and delete own PDF resume without exposing storage keys")
    void shouldHandleFullStudentResumeLifecycle() throws Exception {
        // Initially empty -> 204 No Content
        mockMvc.perform(get("/api/student/resume")
                        .header("Authorization", studentToken))
                .andExpect(status().isNoContent());

        // Upload PDF
        MockMultipartFile firstPdf = new MockMultipartFile("file", "alex_v1.pdf", "application/pdf", samplePdf());
        MvcResult uploadResult = mockMvc.perform(multipart("/api/student/resume")
                        .file(firstPdf)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("alex_v1.pdf"))
                .andExpect(jsonPath("$.contentType").value("application/pdf"))
                .andExpect(jsonPath("$.fileSize").value(samplePdf().length))
                .andExpect(jsonPath("$.uploadedAt").isString())
                .andReturn();

        String body1 = uploadResult.getResponse().getContentAsString();
        assertFalse(body1.contains("storageKey"));
        assertFalse(body1.contains("campusbridge-test-resumes"));

        // Another student still has no resume (strict isolation by JWT identity)
        mockMvc.perform(get("/api/student/resume")
                        .header("Authorization", secondStudentToken))
                .andExpect(status().isNoContent());

        // Replace PDF
        MockMultipartFile secondPdf = new MockMultipartFile("file", "alex_v2.pdf", "application/pdf", samplePdf());
        mockMvc.perform(multipart("/api/student/resume")
                        .file(secondPdf)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("alex_v2.pdf"));

        // Download PDF
        mockMvc.perform(get("/api/student/resume/download")
                        .header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("Content-Disposition", containsString("alex_v2.pdf")))
                .andExpect(content().bytes(samplePdf()));

        // Delete PDF
        mockMvc.perform(delete("/api/student/resume")
                        .header("Authorization", studentToken))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/student/resume")
                        .header("Authorization", studentToken))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("Rejects invalid file types, missing files, and oversized files (> 5 MB)")
    void shouldRejectInvalidUploads() throws Exception {
        // Missing file
        mockMvc.perform(multipart("/api/student/resume")
                        .header("Authorization", studentToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isString());

        // Invalid extension / MIME
        MockMultipartFile txtFile = new MockMultipartFile(
                "file",
                "resume.txt",
                "text/plain",
                "hello world".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/student/resume")
                        .file(txtFile)
                        .header("Authorization", studentToken))
                .andExpect(status().isBadRequest());

        // Oversized (> 5 MB)
        byte[] oversized = new byte[5 * 1024 * 1024 + 10];
        System.arraycopy("%PDF-1.4\n".getBytes(StandardCharsets.US_ASCII), 0, oversized, 0, 9);
        System.arraycopy("\n%%EOF".getBytes(StandardCharsets.US_ASCII), 0, oversized, oversized.length - 6, 6);
        MockMultipartFile bigPdf = new MockMultipartFile("file", "huge.pdf", "application/pdf", oversized);
        mockMvc.perform(multipart("/api/student/resume")
                        .file(bigPdf)
                        .header("Authorization", studentToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("5 MB")));
    }

    @Test
    @DisplayName("Recruiters cannot call student resume endpoints and only the owning recruiter can download an applicant's resume")
    void shouldEnforceRoleAndOwnershipOnRecruiterResumeAccess() throws Exception {
        // Recruiter denied on student resume endpoint
        mockMvc.perform(get("/api/student/resume")
                        .header("Authorization", recruiterToken))
                .andExpect(status().isForbidden());

        // Student uploads resume
        MockMultipartFile pdf = new MockMultipartFile("file", "candidate_cv.pdf", "application/pdf", samplePdf());
        mockMvc.perform(multipart("/api/student/resume")
                        .file(pdf)
                        .header("Authorization", studentToken))
                .andExpect(status().isOk());

        // Create a job owned by recruiterUserId and an application by studentUserId
        Job job = new Job(
                "Resume Verify Job",
                "TestCo",
                "Pune",
                9.5,
                LocalDate.now().plusDays(10),
                "Role description",
                new EligibilityRuleEmbeddable(List.of(Branch.CS), new BigDecimal("7.00"), 0, List.of("Java")),
                recruiterUserId
        );
        Job savedJob = jobRepository.save(job);

        Application app = new Application(savedJob.getId(), studentUserId, ApplicationStatus.APPLIED);
        Application savedApp = applicationRepository.save(app);

        // Owning recruiter sees resume metadata in applicants API
        mockMvc.perform(get("/api/recruiter/jobs/{jobId}/applicants", savedJob.getId())
                        .header("Authorization", recruiterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].resume.fileName").value("candidate_cv.pdf"));

        // Owning recruiter can preview/download applicant resume
        mockMvc.perform(get("/api/recruiter/applications/{appId}/resume/download", savedApp.getId())
                        .param("inline", "true")
                        .header("Authorization", recruiterToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("Content-Disposition", containsString("inline")))
                .andExpect(content().bytes(samplePdf()));

        // Different recruiter is denied with 403 Forbidden
        mockMvc.perform(get("/api/recruiter/applications/{appId}/resume/download", savedApp.getId())
                        .header("Authorization", secondRecruiterToken))
                .andExpect(status().isForbidden());

        // Student is denied on recruiter resume endpoint with 403 Forbidden
        mockMvc.perform(get("/api/recruiter/applications/{appId}/resume/download", savedApp.getId())
                        .header("Authorization", secondStudentToken))
                .andExpect(status().isForbidden());

        // Cleanup test resume
        mockMvc.perform(delete("/api/student/resume")
                        .header("Authorization", studentToken))
                .andExpect(status().isNoContent());
    }
}

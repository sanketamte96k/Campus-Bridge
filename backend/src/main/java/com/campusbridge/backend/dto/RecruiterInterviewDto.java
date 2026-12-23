package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.ApplicationStatus;
import com.campusbridge.backend.enums.InterviewMode;
import com.campusbridge.backend.enums.InterviewRound;
import com.campusbridge.backend.enums.InterviewStatus;

import java.util.ArrayList;
import java.util.List;

public class RecruiterInterviewDto {

    private String id;
    private String applicationId;
    private ApplicationStatus applicationStatus;
    private String jobId;
    private String jobTitle;
    private String company;
    private String studentId;
    private String studentName;
    private String studentEmail;
    private StudentProfileDto studentProfile;
    private ResumeDto studentResume;
    private int roundNumber;
    private String title;
    private String interviewDate;
    private String startTime;
    private String endTime;
    private String timezone;
    private InterviewMode interviewMode;
    private String meetingUrl;
    private String venue;
    private InterviewRound interviewRound;
    private String instructions;
    private InterviewStatus status;
    private String responseReason;
    private String createdAt;
    private String respondedAt;
    private String completedAt;
    private String cancelledAt;
    private List<InterviewRescheduleRequestDto> rescheduleRequests = new ArrayList<>();
    private InterviewFeedbackDto feedback;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getApplicationId() { return applicationId; }
    public void setApplicationId(String applicationId) { this.applicationId = applicationId; }

    public ApplicationStatus getApplicationStatus() { return applicationStatus; }
    public void setApplicationStatus(ApplicationStatus applicationStatus) { this.applicationStatus = applicationStatus; }

    public String getJobId() { return jobId; }
    public void setJobId(String jobId) { this.jobId = jobId; }

    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }

    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public String getStudentName() { return studentName; }
    public void setStudentName(String studentName) { this.studentName = studentName; }

    public String getStudentEmail() { return studentEmail; }
    public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

    public StudentProfileDto getStudentProfile() { return studentProfile; }
    public void setStudentProfile(StudentProfileDto studentProfile) { this.studentProfile = studentProfile; }

    public ResumeDto getStudentResume() { return studentResume; }
    public void setStudentResume(ResumeDto studentResume) { this.studentResume = studentResume; }

    public int getRoundNumber() { return roundNumber; }
    public void setRoundNumber(int roundNumber) { this.roundNumber = roundNumber; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getInterviewDate() { return interviewDate; }
    public void setInterviewDate(String interviewDate) { this.interviewDate = interviewDate; }

    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }

    public String getEndTime() { return endTime; }
    public void setEndTime(String endTime) { this.endTime = endTime; }

    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }

    public InterviewMode getInterviewMode() { return interviewMode; }
    public void setInterviewMode(InterviewMode interviewMode) { this.interviewMode = interviewMode; }

    public String getMeetingUrl() { return meetingUrl; }
    public void setMeetingUrl(String meetingUrl) { this.meetingUrl = meetingUrl; }

    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }

    public InterviewRound getInterviewRound() { return interviewRound; }
    public void setInterviewRound(InterviewRound interviewRound) { this.interviewRound = interviewRound; }

    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }

    public InterviewStatus getStatus() { return status; }
    public void setStatus(InterviewStatus status) { this.status = status; }

    public String getResponseReason() { return responseReason; }
    public void setResponseReason(String responseReason) { this.responseReason = responseReason; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getRespondedAt() { return respondedAt; }
    public void setRespondedAt(String respondedAt) { this.respondedAt = respondedAt; }

    public String getCompletedAt() { return completedAt; }
    public void setCompletedAt(String completedAt) { this.completedAt = completedAt; }

    public String getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(String cancelledAt) { this.cancelledAt = cancelledAt; }

    public List<InterviewRescheduleRequestDto> getRescheduleRequests() { return rescheduleRequests; }
    public void setRescheduleRequests(List<InterviewRescheduleRequestDto> rescheduleRequests) {
        this.rescheduleRequests = rescheduleRequests != null ? rescheduleRequests : new ArrayList<>();
    }

    public InterviewFeedbackDto getFeedback() { return feedback; }
    public void setFeedback(InterviewFeedbackDto feedback) { this.feedback = feedback; }
}

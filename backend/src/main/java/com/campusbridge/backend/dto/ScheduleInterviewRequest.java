package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.InterviewMode;
import com.campusbridge.backend.enums.InterviewRound;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;

public class ScheduleInterviewRequest {

    @NotBlank(message = "Interview title is required.")
    @Size(max = 150, message = "Interview title must be at most 150 characters.")
    private String title;

    @NotNull(message = "Interview date is required.")
    private LocalDate interviewDate;

    @NotNull(message = "Start time is required.")
    private LocalTime startTime;

    @NotNull(message = "End time is required.")
    private LocalTime endTime;

    @Size(max = 64, message = "Timezone must be at most 64 characters.")
    private String timezone = "Asia/Kolkata";

    @NotNull(message = "Interview mode is required.")
    private InterviewMode interviewMode;

    @Size(max = 500, message = "Meeting URL must be at most 500 characters.")
    private String meetingUrl;

    @Size(max = 500, message = "Venue must be at most 500 characters.")
    private String venue;

    @NotNull(message = "Interview round is required.")
    private InterviewRound interviewRound;

    @Size(max = 2000, message = "Instructions must be at most 2000 characters.")
    private String instructions;

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public LocalDate getInterviewDate() { return interviewDate; }
    public void setInterviewDate(LocalDate interviewDate) { this.interviewDate = interviewDate; }

    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }

    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }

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
}

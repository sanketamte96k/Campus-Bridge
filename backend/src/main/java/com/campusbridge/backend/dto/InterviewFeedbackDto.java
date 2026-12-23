package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.InterviewRecommendation;

public class InterviewFeedbackDto {

    private String id;
    private String interviewId;
    private int technicalRating;
    private int communicationRating;
    private int problemSolvingRating;
    private int overallRating;
    private String strengths;
    private String improvementAreas;
    private String interviewerNotes;
    private InterviewRecommendation recommendation;
    private String createdAt;
    private String updatedAt;

    public InterviewFeedbackDto() {
    }

    public InterviewFeedbackDto(
            String id,
            String interviewId,
            int technicalRating,
            int communicationRating,
            int problemSolvingRating,
            int overallRating,
            String strengths,
            String improvementAreas,
            String interviewerNotes,
            InterviewRecommendation recommendation,
            String createdAt,
            String updatedAt
    ) {
        this.id = id;
        this.interviewId = interviewId;
        this.technicalRating = technicalRating;
        this.communicationRating = communicationRating;
        this.problemSolvingRating = problemSolvingRating;
        this.overallRating = overallRating;
        this.strengths = strengths;
        this.improvementAreas = improvementAreas;
        this.interviewerNotes = interviewerNotes;
        this.recommendation = recommendation;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getInterviewId() { return interviewId; }
    public void setInterviewId(String interviewId) { this.interviewId = interviewId; }

    public int getTechnicalRating() { return technicalRating; }
    public void setTechnicalRating(int technicalRating) { this.technicalRating = technicalRating; }

    public int getCommunicationRating() { return communicationRating; }
    public void setCommunicationRating(int communicationRating) { this.communicationRating = communicationRating; }

    public int getProblemSolvingRating() { return problemSolvingRating; }
    public void setProblemSolvingRating(int problemSolvingRating) { this.problemSolvingRating = problemSolvingRating; }

    public int getOverallRating() { return overallRating; }
    public void setOverallRating(int overallRating) { this.overallRating = overallRating; }

    public String getStrengths() { return strengths; }
    public void setStrengths(String strengths) { this.strengths = strengths; }

    public String getImprovementAreas() { return improvementAreas; }
    public void setImprovementAreas(String improvementAreas) { this.improvementAreas = improvementAreas; }

    public String getInterviewerNotes() { return interviewerNotes; }
    public void setInterviewerNotes(String interviewerNotes) { this.interviewerNotes = interviewerNotes; }

    public InterviewRecommendation getRecommendation() { return recommendation; }
    public void setRecommendation(InterviewRecommendation recommendation) { this.recommendation = recommendation; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}

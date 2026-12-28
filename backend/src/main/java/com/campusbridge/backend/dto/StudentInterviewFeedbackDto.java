package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.InterviewRecommendation;

/**
 * Student-facing feedback summary. Explicitly omits private interviewer notes.
 */
public class StudentInterviewFeedbackDto {

    private int overallRating;
    private String strengths;
    private String improvementAreas;
    private InterviewRecommendation recommendation;

    public StudentInterviewFeedbackDto() {
    }

    public StudentInterviewFeedbackDto(
            int overallRating,
            String strengths,
            String improvementAreas,
            InterviewRecommendation recommendation
    ) {
        this.overallRating = overallRating;
        this.strengths = strengths;
        this.improvementAreas = improvementAreas;
        this.recommendation = recommendation;
    }

    public int getOverallRating() { return overallRating; }
    public void setOverallRating(int overallRating) { this.overallRating = overallRating; }

    public String getStrengths() { return strengths; }
    public void setStrengths(String strengths) { this.strengths = strengths; }

    public String getImprovementAreas() { return improvementAreas; }
    public void setImprovementAreas(String improvementAreas) { this.improvementAreas = improvementAreas; }

    public InterviewRecommendation getRecommendation() { return recommendation; }
    public void setRecommendation(InterviewRecommendation recommendation) { this.recommendation = recommendation; }
}

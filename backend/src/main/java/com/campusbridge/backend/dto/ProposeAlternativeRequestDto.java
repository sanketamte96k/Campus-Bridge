package com.campusbridge.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;

public class ProposeAlternativeRequestDto {

    @NotNull(message = "Alternative date is required.")
    private LocalDate alternativeDate;

    @NotNull(message = "Alternative start time is required.")
    private LocalTime alternativeStartTime;

    @NotNull(message = "Alternative end time is required.")
    private LocalTime alternativeEndTime;

    @Size(max = 500, message = "Reviewer note must be at most 500 characters.")
    private String reviewerNote;

    public LocalDate getAlternativeDate() { return alternativeDate; }
    public void setAlternativeDate(LocalDate alternativeDate) { this.alternativeDate = alternativeDate; }

    public LocalTime getAlternativeStartTime() { return alternativeStartTime; }
    public void setAlternativeStartTime(LocalTime alternativeStartTime) { this.alternativeStartTime = alternativeStartTime; }

    public LocalTime getAlternativeEndTime() { return alternativeEndTime; }
    public void setAlternativeEndTime(LocalTime alternativeEndTime) { this.alternativeEndTime = alternativeEndTime; }

    public String getReviewerNote() { return reviewerNote; }
    public void setReviewerNote(String reviewerNote) { this.reviewerNote = reviewerNote; }
}

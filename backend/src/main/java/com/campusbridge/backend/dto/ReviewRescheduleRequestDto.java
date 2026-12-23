package com.campusbridge.backend.dto;

import jakarta.validation.constraints.Size;

public class ReviewRescheduleRequestDto {

    @Size(max = 500, message = "Reviewer note must be at most 500 characters.")
    private String reviewerNote;

    public String getReviewerNote() { return reviewerNote; }
    public void setReviewerNote(String reviewerNote) { this.reviewerNote = reviewerNote; }
}

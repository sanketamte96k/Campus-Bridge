package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.RescheduleRequestStatus;

public class InterviewRescheduleRequestDto {

    private String id;
    private String interviewId;
    private String proposedDate;
    private String proposedStartTime;
    private String proposedEndTime;
    private String reason;
    private RescheduleRequestStatus status;
    private String reviewerNote;
    private String createdAt;
    private String reviewedAt;

    public InterviewRescheduleRequestDto() {
    }

    public InterviewRescheduleRequestDto(
            String id,
            String interviewId,
            String proposedDate,
            String proposedStartTime,
            String proposedEndTime,
            String reason,
            RescheduleRequestStatus status,
            String reviewerNote,
            String createdAt,
            String reviewedAt
    ) {
        this.id = id;
        this.interviewId = interviewId;
        this.proposedDate = proposedDate;
        this.proposedStartTime = proposedStartTime;
        this.proposedEndTime = proposedEndTime;
        this.reason = reason;
        this.status = status;
        this.reviewerNote = reviewerNote;
        this.createdAt = createdAt;
        this.reviewedAt = reviewedAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getInterviewId() { return interviewId; }
    public void setInterviewId(String interviewId) { this.interviewId = interviewId; }

    public String getProposedDate() { return proposedDate; }
    public void setProposedDate(String proposedDate) { this.proposedDate = proposedDate; }

    public String getProposedStartTime() { return proposedStartTime; }
    public void setProposedStartTime(String proposedStartTime) { this.proposedStartTime = proposedStartTime; }

    public String getProposedEndTime() { return proposedEndTime; }
    public void setProposedEndTime(String proposedEndTime) { this.proposedEndTime = proposedEndTime; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public RescheduleRequestStatus getStatus() { return status; }
    public void setStatus(RescheduleRequestStatus status) { this.status = status; }

    public String getReviewerNote() { return reviewerNote; }
    public void setReviewerNote(String reviewerNote) { this.reviewerNote = reviewerNote; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(String reviewedAt) { this.reviewedAt = reviewedAt; }
}

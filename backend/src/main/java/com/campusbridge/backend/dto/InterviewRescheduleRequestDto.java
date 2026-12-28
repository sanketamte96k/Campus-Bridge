package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.RescheduleReasonCategory;
import com.campusbridge.backend.enums.RescheduleRequestStatus;

public class InterviewRescheduleRequestDto {

    private String id;
    private String interviewId;
    private String originalDate;
    private String originalStartTime;
    private String originalEndTime;
    private String proposedDate;
    private String proposedStartTime;
    private String proposedEndTime;
    private String alternativeDate;
    private String alternativeStartTime;
    private String alternativeEndTime;
    private RescheduleReasonCategory reasonCategory;
    private String reason;
    private String additionalMessage;
    private RescheduleRequestStatus status;
    private String reviewerNote;
    private String createdAt;
    private String reviewedAt;
    private String finalConfirmedAt;

    public InterviewRescheduleRequestDto() {
    }

    public InterviewRescheduleRequestDto(
            String id,
            String interviewId,
            String originalDate,
            String originalStartTime,
            String originalEndTime,
            String proposedDate,
            String proposedStartTime,
            String proposedEndTime,
            String alternativeDate,
            String alternativeStartTime,
            String alternativeEndTime,
            RescheduleReasonCategory reasonCategory,
            String reason,
            String additionalMessage,
            RescheduleRequestStatus status,
            String reviewerNote,
            String createdAt,
            String reviewedAt,
            String finalConfirmedAt
    ) {
        this.id = id;
        this.interviewId = interviewId;
        this.originalDate = originalDate;
        this.originalStartTime = originalStartTime;
        this.originalEndTime = originalEndTime;
        this.proposedDate = proposedDate;
        this.proposedStartTime = proposedStartTime;
        this.proposedEndTime = proposedEndTime;
        this.alternativeDate = alternativeDate;
        this.alternativeStartTime = alternativeStartTime;
        this.alternativeEndTime = alternativeEndTime;
        this.reasonCategory = reasonCategory;
        this.reason = reason;
        this.additionalMessage = additionalMessage;
        this.status = status;
        this.reviewerNote = reviewerNote;
        this.createdAt = createdAt;
        this.reviewedAt = reviewedAt;
        this.finalConfirmedAt = finalConfirmedAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getInterviewId() { return interviewId; }
    public void setInterviewId(String interviewId) { this.interviewId = interviewId; }

    public String getOriginalDate() { return originalDate; }
    public void setOriginalDate(String originalDate) { this.originalDate = originalDate; }

    public String getOriginalStartTime() { return originalStartTime; }
    public void setOriginalStartTime(String originalStartTime) { this.originalStartTime = originalStartTime; }

    public String getOriginalEndTime() { return originalEndTime; }
    public void setOriginalEndTime(String originalEndTime) { this.originalEndTime = originalEndTime; }

    public String getProposedDate() { return proposedDate; }
    public void setProposedDate(String proposedDate) { this.proposedDate = proposedDate; }

    public String getProposedStartTime() { return proposedStartTime; }
    public void setProposedStartTime(String proposedStartTime) { this.proposedStartTime = proposedStartTime; }

    public String getProposedEndTime() { return proposedEndTime; }
    public void setProposedEndTime(String proposedEndTime) { this.proposedEndTime = proposedEndTime; }

    public String getAlternativeDate() { return alternativeDate; }
    public void setAlternativeDate(String alternativeDate) { this.alternativeDate = alternativeDate; }

    public String getAlternativeStartTime() { return alternativeStartTime; }
    public void setAlternativeStartTime(String alternativeStartTime) { this.alternativeStartTime = alternativeStartTime; }

    public String getAlternativeEndTime() { return alternativeEndTime; }
    public void setAlternativeEndTime(String alternativeEndTime) { this.alternativeEndTime = alternativeEndTime; }

    public RescheduleReasonCategory getReasonCategory() { return reasonCategory; }
    public void setReasonCategory(RescheduleReasonCategory reasonCategory) { this.reasonCategory = reasonCategory; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getAdditionalMessage() { return additionalMessage; }
    public void setAdditionalMessage(String additionalMessage) { this.additionalMessage = additionalMessage; }

    public RescheduleRequestStatus getStatus() { return status; }
    public void setStatus(RescheduleRequestStatus status) { this.status = status; }

    public String getReviewerNote() { return reviewerNote; }
    public void setReviewerNote(String reviewerNote) { this.reviewerNote = reviewerNote; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(String reviewedAt) { this.reviewedAt = reviewedAt; }

    public String getFinalConfirmedAt() { return finalConfirmedAt; }
    public void setFinalConfirmedAt(String finalConfirmedAt) { this.finalConfirmedAt = finalConfirmedAt; }
}

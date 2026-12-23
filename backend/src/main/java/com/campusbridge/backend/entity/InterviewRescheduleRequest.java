package com.campusbridge.backend.entity;

import com.campusbridge.backend.enums.RescheduleReasonCategory;
import com.campusbridge.backend.enums.RescheduleRequestStatus;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(
        name = "interview_reschedule_requests",
        indexes = {
                @Index(name = "idx_reschedule_interview_id", columnList = "interview_id"),
                @Index(name = "idx_reschedule_status", columnList = "status")
        }
)
public class InterviewRescheduleRequest {

    @Id
    @Column(length = 36, nullable = false, updatable = false)
    private String id;

    @Column(name = "interview_id", nullable = false, length = 36)
    private String interviewId;

    @Column(name = "requested_by", nullable = false, length = 36)
    private String requestedBy;

    @Column(name = "original_date")
    private LocalDate originalDate;

    @Column(name = "original_start_time")
    private LocalTime originalStartTime;

    @Column(name = "original_end_time")
    private LocalTime originalEndTime;

    @Column(name = "proposed_date", nullable = false)
    private LocalDate proposedDate;

    @Column(name = "proposed_start_time", nullable = false)
    private LocalTime proposedStartTime;

    @Column(name = "proposed_end_time", nullable = false)
    private LocalTime proposedEndTime;

    @Column(name = "alternative_date")
    private LocalDate alternativeDate;

    @Column(name = "alternative_start_time")
    private LocalTime alternativeStartTime;

    @Column(name = "alternative_end_time")
    private LocalTime alternativeEndTime;

    @Column(nullable = false, length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason_category", nullable = false, length = 40)
    private RescheduleReasonCategory reasonCategory;

    @Column(name = "additional_message", length = 500)
    private String additionalMessage;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private RescheduleRequestStatus status;

    @Column(name = "reviewer_note", length = 500)
    private String reviewerNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "final_confirmed_at")
    private LocalDateTime finalConfirmedAt;

    public InterviewRescheduleRequest() {
    }

    @PrePersist
    public void prePersist() {
        if (this.id == null || this.id.isBlank()) {
            this.id = UUID.randomUUID().toString();
        }
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.status == null) {
            this.status = RescheduleRequestStatus.PENDING;
        }
        if (this.reasonCategory == null) {
            this.reasonCategory = RescheduleReasonCategory.OTHER;
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getInterviewId() { return interviewId; }
    public void setInterviewId(String interviewId) { this.interviewId = interviewId; }

    public String getRequestedBy() { return requestedBy; }
    public void setRequestedBy(String requestedBy) { this.requestedBy = requestedBy; }

    public LocalDate getOriginalDate() { return originalDate; }
    public void setOriginalDate(LocalDate originalDate) { this.originalDate = originalDate; }

    public LocalTime getOriginalStartTime() { return originalStartTime; }
    public void setOriginalStartTime(LocalTime originalStartTime) { this.originalStartTime = originalStartTime; }

    public LocalTime getOriginalEndTime() { return originalEndTime; }
    public void setOriginalEndTime(LocalTime originalEndTime) { this.originalEndTime = originalEndTime; }

    public LocalDate getProposedDate() { return proposedDate; }
    public void setProposedDate(LocalDate proposedDate) { this.proposedDate = proposedDate; }

    public LocalTime getProposedStartTime() { return proposedStartTime; }
    public void setProposedStartTime(LocalTime proposedStartTime) { this.proposedStartTime = proposedStartTime; }

    public LocalTime getProposedEndTime() { return proposedEndTime; }
    public void setProposedEndTime(LocalTime proposedEndTime) { this.proposedEndTime = proposedEndTime; }

    public LocalDate getAlternativeDate() { return alternativeDate; }
    public void setAlternativeDate(LocalDate alternativeDate) { this.alternativeDate = alternativeDate; }

    public LocalTime getAlternativeStartTime() { return alternativeStartTime; }
    public void setAlternativeStartTime(LocalTime alternativeStartTime) { this.alternativeStartTime = alternativeStartTime; }

    public LocalTime getAlternativeEndTime() { return alternativeEndTime; }
    public void setAlternativeEndTime(LocalTime alternativeEndTime) { this.alternativeEndTime = alternativeEndTime; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public RescheduleReasonCategory getReasonCategory() { return reasonCategory; }
    public void setReasonCategory(RescheduleReasonCategory reasonCategory) { this.reasonCategory = reasonCategory; }

    public String getAdditionalMessage() { return additionalMessage; }
    public void setAdditionalMessage(String additionalMessage) { this.additionalMessage = additionalMessage; }

    public RescheduleRequestStatus getStatus() { return status; }
    public void setStatus(RescheduleRequestStatus status) { this.status = status; }

    public String getReviewerNote() { return reviewerNote; }
    public void setReviewerNote(String reviewerNote) { this.reviewerNote = reviewerNote; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) { this.reviewedAt = reviewedAt; }

    public LocalDateTime getFinalConfirmedAt() { return finalConfirmedAt; }
    public void setFinalConfirmedAt(LocalDateTime finalConfirmedAt) { this.finalConfirmedAt = finalConfirmedAt; }
}

package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.RescheduleReasonCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;

public class StudentRescheduleRequestDto {

    @NotNull(message = "Proposed date is required.")
    private LocalDate proposedDate;

    @NotNull(message = "Proposed start time is required.")
    private LocalTime proposedStartTime;

    @NotNull(message = "Proposed end time is required.")
    private LocalTime proposedEndTime;

    @NotBlank(message = "Please provide a reason for rescheduling.")
    @Size(max = 500, message = "Reason must be at most 500 characters.")
    private String reason;

    private RescheduleReasonCategory reasonCategory = RescheduleReasonCategory.OTHER;

    @Size(max = 500, message = "Additional message must be at most 500 characters.")
    private String additionalMessage;

    public LocalDate getProposedDate() { return proposedDate; }
    public void setProposedDate(LocalDate proposedDate) { this.proposedDate = proposedDate; }

    public LocalTime getProposedStartTime() { return proposedStartTime; }
    public void setProposedStartTime(LocalTime proposedStartTime) { this.proposedStartTime = proposedStartTime; }

    public LocalTime getProposedEndTime() { return proposedEndTime; }
    public void setProposedEndTime(LocalTime proposedEndTime) { this.proposedEndTime = proposedEndTime; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public RescheduleReasonCategory getReasonCategory() { return reasonCategory; }
    public void setReasonCategory(RescheduleReasonCategory reasonCategory) { this.reasonCategory = reasonCategory; }

    public String getAdditionalMessage() { return additionalMessage; }
    public void setAdditionalMessage(String additionalMessage) { this.additionalMessage = additionalMessage; }
}

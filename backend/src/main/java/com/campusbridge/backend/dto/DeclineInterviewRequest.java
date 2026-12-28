package com.campusbridge.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class DeclineInterviewRequest {

    @NotBlank(message = "Please provide a reason for declining the interview.")
    @Size(max = 500, message = "Decline reason must be at most 500 characters.")
    private String reason;

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}

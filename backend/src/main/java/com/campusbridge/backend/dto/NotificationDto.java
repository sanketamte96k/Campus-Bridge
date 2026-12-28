package com.campusbridge.backend.dto;

import com.campusbridge.backend.enums.NotificationType;

public class NotificationDto {

    private String id;
    private NotificationType type;
    private String title;
    private String message;
    private String relatedApplicationId;
    private String relatedInterviewId;
    private boolean read;
    private String createdAt;

    public NotificationDto() {
    }

    public NotificationDto(
            String id,
            NotificationType type,
            String title,
            String message,
            String relatedApplicationId,
            String relatedInterviewId,
            boolean read,
            String createdAt
    ) {
        this.id = id;
        this.type = type;
        this.title = title;
        this.message = message;
        this.relatedApplicationId = relatedApplicationId;
        this.relatedInterviewId = relatedInterviewId;
        this.read = read;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public NotificationType getType() { return type; }
    public void setType(NotificationType type) { this.type = type; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getRelatedApplicationId() { return relatedApplicationId; }
    public void setRelatedApplicationId(String relatedApplicationId) { this.relatedApplicationId = relatedApplicationId; }

    public String getRelatedInterviewId() { return relatedInterviewId; }
    public void setRelatedInterviewId(String relatedInterviewId) { this.relatedInterviewId = relatedInterviewId; }

    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
}

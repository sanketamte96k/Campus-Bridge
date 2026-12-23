package com.campusbridge.backend.service;

import com.campusbridge.backend.dto.NotificationDto;
import com.campusbridge.backend.entity.Notification;
import com.campusbridge.backend.enums.NotificationType;
import com.campusbridge.backend.exception.ForbiddenException;
import com.campusbridge.backend.exception.ResourceNotFoundException;
import com.campusbridge.backend.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public NotificationDto createNotification(
            String userId,
            NotificationType type,
            String title,
            String message,
            String relatedApplicationId,
            String relatedInterviewId
    ) {
        Notification notification = new Notification();
        notification.setUserId(userId);
        notification.setType(type);
        notification.setTitle(truncate(title, 150));
        notification.setMessage(truncate(message, 500));
        notification.setRelatedApplicationId(relatedApplicationId);
        notification.setRelatedInterviewId(relatedInterviewId);
        notification.setRead(false);

        Notification saved = notificationRepository.save(notification);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> getMyNotifications(String userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(String userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public NotificationDto markAsRead(String notificationId, String userId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));

        if (!notification.getUserId().equals(userId)) {
            throw new ForbiddenException("You do not have permission to update this notification.");
        }

        notification.setRead(true);
        return toDto(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllAsRead(String userId) {
        List<Notification> notifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        boolean changed = false;
        for (Notification n : notifications) {
            if (!n.isRead()) {
                n.setRead(true);
                changed = true;
            }
        }
        if (changed) {
            notificationRepository.saveAll(notifications);
        }
    }

    public NotificationDto toDto(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getRelatedApplicationId(),
                notification.getRelatedInterviewId(),
                notification.isRead(),
                notification.getCreatedAt() != null
                        ? notification.getCreatedAt().format(DateTimeFormatter.ISO_DATE_TIME)
                        : null
        );
    }

    private static String truncate(String value, int maxLength) {
        if (value == null) {
            return "";
        }
        String trimmed = value.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }
}

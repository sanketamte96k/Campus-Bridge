-- ============================================================================
-- Migration V8: Interview Management & In-App Notifications
-- Description:
--   1. Extends applications.status CHECK constraint and length for interview
--      lifecycle states (INTERVIEW_SCHEDULED, INTERVIEW_CONFIRMED,
--      INTERVIEW_COMPLETED) and adds decision_at timestamp.
--   2. Creates interviews table preserving multi-round interview history.
--   3. Creates interview_reschedule_requests table for student reschedule workflows.
--   4. Creates interview_feedback table for structured post-interview evaluation.
--   5. Creates notifications table for persistent in-app alerts.
-- ============================================================================

-- 1. Extend applications status and add decision_at timestamp
ALTER TABLE applications
    DROP CHECK ck_applications_status;

ALTER TABLE applications
    MODIFY COLUMN status VARCHAR(30) NOT NULL,
    ADD COLUMN decision_at DATETIME(6) NULL;

ALTER TABLE applications
    ADD CONSTRAINT ck_applications_status CHECK (
        status IN (
            'APPLIED',
            'SHORTLISTED',
            'INTERVIEW_SCHEDULED',
            'INTERVIEW_CONFIRMED',
            'INTERVIEW_COMPLETED',
            'SELECTED',
            'REJECTED',
            'WITHDRAWN'
        )
    );

-- 2. Create interviews table (supports multiple rounds per application)
CREATE TABLE IF NOT EXISTS interviews (
    id VARCHAR(36) NOT NULL,
    application_id VARCHAR(36) NOT NULL,
    recruiter_id VARCHAR(36) NOT NULL,
    round_number INT NOT NULL DEFAULT 1,
    title VARCHAR(150) NOT NULL,
    interview_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    interview_mode VARCHAR(20) NOT NULL,
    meeting_url VARCHAR(500) NULL,
    venue VARCHAR(500) NULL,
    interview_round VARCHAR(30) NOT NULL,
    instructions TEXT NULL,
    status VARCHAR(30) NOT NULL,
    response_reason VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    responded_at DATETIME(6) NULL,
    completed_at DATETIME(6) NULL,
    cancelled_at DATETIME(6) NULL,

    CONSTRAINT pk_interviews PRIMARY KEY (id),
    CONSTRAINT fk_interviews_application_id FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE RESTRICT,
    CONSTRAINT fk_interviews_recruiter_id FOREIGN KEY (recruiter_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT ck_interviews_mode CHECK (interview_mode IN ('ONLINE', 'OFFLINE')),
    CONSTRAINT ck_interviews_round CHECK (interview_round IN ('TECHNICAL', 'HR', 'CODING', 'MANAGERIAL', 'OTHER')),
    CONSTRAINT ck_interviews_status CHECK (
        status IN ('PENDING_RESPONSE', 'CONFIRMED', 'RESCHEDULE_REQUESTED', 'DECLINED', 'CANCELLED', 'COMPLETED')
    ),
    CONSTRAINT ck_interviews_time_order CHECK (end_time > start_time),
    CONSTRAINT ck_interviews_round_number CHECK (round_number >= 1),

    INDEX idx_interviews_application_id (application_id),
    INDEX idx_interviews_recruiter_id (recruiter_id),
    INDEX idx_interviews_status (status),
    INDEX idx_interviews_date (interview_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. Create interview_reschedule_requests table
CREATE TABLE IF NOT EXISTS interview_reschedule_requests (
    id VARCHAR(36) NOT NULL,
    interview_id VARCHAR(36) NOT NULL,
    requested_by VARCHAR(36) NOT NULL,
    proposed_date DATE NOT NULL,
    proposed_start_time TIME NOT NULL,
    proposed_end_time TIME NOT NULL,
    reason VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL,
    reviewer_note VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    reviewed_at DATETIME(6) NULL,

    CONSTRAINT pk_reschedule_requests PRIMARY KEY (id),
    CONSTRAINT fk_reschedule_interview_id FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE,
    CONSTRAINT fk_reschedule_requested_by FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT ck_reschedule_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT ck_reschedule_time_order CHECK (proposed_end_time > proposed_start_time),

    INDEX idx_reschedule_interview_id (interview_id),
    INDEX idx_reschedule_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. Create interview_feedback table
CREATE TABLE IF NOT EXISTS interview_feedback (
    id VARCHAR(36) NOT NULL,
    interview_id VARCHAR(36) NOT NULL,
    recruiter_id VARCHAR(36) NOT NULL,
    technical_rating INT NOT NULL,
    communication_rating INT NOT NULL,
    problem_solving_rating INT NOT NULL,
    overall_rating INT NOT NULL,
    strengths TEXT NULL,
    improvement_areas TEXT NULL,
    interviewer_notes TEXT NULL,
    recommendation VARCHAR(30) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_interview_feedback PRIMARY KEY (id),
    CONSTRAINT uq_interview_feedback_interview_id UNIQUE (interview_id),
    CONSTRAINT fk_feedback_interview_id FOREIGN KEY (interview_id) REFERENCES interviews(id) ON DELETE CASCADE,
    CONSTRAINT fk_feedback_recruiter_id FOREIGN KEY (recruiter_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT ck_feedback_technical_rating CHECK (technical_rating BETWEEN 1 AND 5),
    CONSTRAINT ck_feedback_communication_rating CHECK (communication_rating BETWEEN 1 AND 5),
    CONSTRAINT ck_feedback_problem_solving_rating CHECK (problem_solving_rating BETWEEN 1 AND 5),
    CONSTRAINT ck_feedback_overall_rating CHECK (overall_rating BETWEEN 1 AND 5),
    CONSTRAINT ck_feedback_recommendation CHECK (recommendation IN ('SELECTED', 'REJECTED', 'FURTHER_ROUND'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 5. Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) NOT NULL,
    user_id VARCHAR(36) NOT NULL,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500) NOT NULL,
    related_application_id VARCHAR(36) NULL,
    related_interview_id VARCHAR(36) NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_notifications PRIMARY KEY (id),
    CONSTRAINT fk_notifications_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,

    INDEX idx_notifications_user_read_created (user_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================================
-- Migration V9: Student Postponement Categories & Reschedule Audit History
-- Description:
--   1. Adds reason_category and additional_message to interview_reschedule_requests.
--   2. Preserves original_date, original_start_time, original_end_time on each
--      reschedule request so original schedules remain auditable after approval
--      or alternative proposals.
--   3. Extends ck_reschedule_status to include ALTERNATIVE_PROPOSED.
-- ============================================================================

ALTER TABLE interview_reschedule_requests
    ADD COLUMN reason_category VARCHAR(40) NOT NULL DEFAULT 'OTHER' AFTER reason,
    ADD COLUMN additional_message VARCHAR(500) NULL AFTER reason_category,
    ADD COLUMN original_date DATE NULL AFTER requested_by,
    ADD COLUMN original_start_time TIME NULL AFTER original_date,
    ADD COLUMN original_end_time TIME NULL AFTER original_start_time;

UPDATE interview_reschedule_requests r
    JOIN interviews i ON r.interview_id = i.id
SET r.original_date = i.interview_date,
    r.original_start_time = i.start_time,
    r.original_end_time = i.end_time
WHERE r.original_date IS NULL;

ALTER TABLE interview_reschedule_requests
    DROP CHECK ck_reschedule_status;

ALTER TABLE interview_reschedule_requests
    MODIFY COLUMN status VARCHAR(30) NOT NULL,
    ADD CONSTRAINT ck_reschedule_status CHECK (
        status IN ('PENDING', 'APPROVED', 'REJECTED', 'ALTERNATIVE_PROPOSED')
    ),
    ADD CONSTRAINT ck_reschedule_reason_category CHECK (
        reason_category IN (
            'EMERGENCY',
            'MEDICAL',
            'FAMILY',
            'EXAM_COMMITMENT',
            'TECHNICAL_ISSUE',
            'OTHER'
        )
    );

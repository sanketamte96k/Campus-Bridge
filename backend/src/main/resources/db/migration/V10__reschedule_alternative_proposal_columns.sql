-- ============================================================================
-- Migration V10: Non-destructive Alternative Slot Proposals & Confirmation Audit
-- Description:
--   Adds alternative_date, alternative_start_time, alternative_end_time, and
--   final_confirmed_at to interview_reschedule_requests so recruiter
--   alternative proposals preserve the original interview schedule until the
--   student explicitly confirms.
-- ============================================================================

ALTER TABLE interview_reschedule_requests
    ADD COLUMN alternative_date DATE NULL AFTER proposed_end_time,
    ADD COLUMN alternative_start_time TIME NULL AFTER alternative_date,
    ADD COLUMN alternative_end_time TIME NULL AFTER alternative_start_time,
    ADD COLUMN final_confirmed_at DATETIME(6) NULL AFTER reviewed_at;

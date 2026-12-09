-- Migration 002: Extend Assignment, AssignmentSubmission, and Course for full assignment portal
-- Preserves all existing records and constraints.

ALTER TABLE Assignment
    ADD COLUMN attachment_url VARCHAR(500) NULL AFTER description,
    ADD COLUMN allow_resubmission TINYINT(1) NOT NULL DEFAULT 0 AFTER max_marks,
    ADD COLUMN allow_late_submission TINYINT(1) NOT NULL DEFAULT 0 AFTER allow_resubmission;

ALTER TABLE AssignmentSubmission
    ADD COLUMN original_filename VARCHAR(255) NULL AFTER file_url;

ALTER TABLE Course
    ADD COLUMN instructor_user_id INT NULL AFTER instructor_name,
    ADD CONSTRAINT fk_course_instructor_user FOREIGN KEY (instructor_user_id)
        REFERENCES UserAccount(user_id) ON DELETE SET NULL;

-- Up Migration
-- FR-114, #639: one open review session per learner per course. A null course_id is a session
-- across all courses (every row so far, and a request without a course).
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
ALTER TABLE review_sessions ADD COLUMN course_id bigint REFERENCES courses (id) ON DELETE CASCADE;
ALTER TABLE review_sessions DROP CONSTRAINT review_sessions_user_id_key;
CREATE UNIQUE INDEX review_sessions_user_course_idx
  ON review_sessions (user_id, COALESCE(course_id, 0));

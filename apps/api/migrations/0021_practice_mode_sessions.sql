-- Up Migration
-- FR-246 (#290): a language-specific practice mode session is a lesson_sessions row for a course
-- and one of its plugin's modes (course_id and practice_mode set, no lesson, unit, item or topic).
-- It completes through the lesson completion endpoint, like a drill.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
ALTER TABLE lesson_sessions
  ADD COLUMN course_id bigint REFERENCES courses (id) ON DELETE RESTRICT,
  -- The plugin's mode id; modes live in plugin code, not in the database.
  ADD COLUMN practice_mode text CHECK (practice_mode <> ''),
  ADD CONSTRAINT lesson_sessions_mode_with_course CHECK ((course_id IS NULL) = (practice_mode IS NULL)),
  DROP CONSTRAINT lesson_sessions_one_owner,
  ADD CONSTRAINT lesson_sessions_one_owner
    CHECK (num_nonnulls(lesson_id, unit_id, item_id, topic_id, course_id) = 1);
-- Start-or-resume looks up the learner's open session on a course's mode.
CREATE INDEX lesson_sessions_user_course_idx ON lesson_sessions (user_id, course_id);

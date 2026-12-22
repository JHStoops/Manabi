-- Up Migration
-- FR-259, FR-021: section test-out. Its session is a lesson_sessions row for a section (section_id
-- set, no other owner); its state names the units it tests. A pass writes a unit_completions row
-- with tested_out true for each of them, as a unit test-out does for one.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
ALTER TABLE lesson_sessions
  ADD COLUMN section_id bigint REFERENCES sections (id) ON DELETE RESTRICT,
  DROP CONSTRAINT lesson_sessions_one_owner,
  ADD CONSTRAINT lesson_sessions_one_owner
    CHECK (num_nonnulls(lesson_id, unit_id, item_id, topic_id, course_id, study_list_id,
                        story_id, section_id) = 1);
-- Start-or-resume looks up the learner's open session for a section.
CREATE INDEX lesson_sessions_user_section_idx ON lesson_sessions (user_id, section_id);

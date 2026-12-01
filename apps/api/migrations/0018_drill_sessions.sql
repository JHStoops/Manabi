-- Up Migration
-- FR-094 (#76): a practice drill on one item is a lesson_sessions row for the item (item_id set,
-- no lesson_id or unit_id). It completes through the lesson completion endpoint, like a challenge.
ALTER TABLE lesson_sessions
  ADD COLUMN item_id bigint REFERENCES items (id) ON DELETE RESTRICT,
  DROP CONSTRAINT lesson_sessions_lesson_or_unit,
  ADD CONSTRAINT lesson_sessions_one_owner CHECK (num_nonnulls(lesson_id, unit_id, item_id) = 1);
-- Start-or-resume looks up the learner's open drill on an item.
CREATE INDEX lesson_sessions_user_item_idx ON lesson_sessions (user_id, item_id);

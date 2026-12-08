-- Up Migration
-- FR-250 (#293): a learner's own study lists, private and per course. They hold any items of the
-- list's course (words, kanji, kana, grammar). Learner data: deleting the account deletes them.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
CREATE TABLE study_lists (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  course_id  bigint NOT NULL REFERENCES courses (id),
  name       text NOT NULL CHECK (name <> '' AND char_length(name) <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- A list name is unique per learner and course, ignoring case.
CREATE UNIQUE INDEX study_lists_name_idx ON study_lists (user_id, course_id, lower(name));

CREATE TABLE study_list_items (
  list_id  bigint NOT NULL REFERENCES study_lists (id) ON DELETE CASCADE,
  item_id  bigint NOT NULL REFERENCES items (id),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, item_id)
);

-- FR-250: a list practice session is a lesson_sessions row for the list (study_list_id set, no
-- lesson, unit, item, topic or course). Deleting the list drops its open session.
ALTER TABLE lesson_sessions
  ADD COLUMN study_list_id bigint REFERENCES study_lists (id) ON DELETE CASCADE,
  DROP CONSTRAINT lesson_sessions_one_owner,
  ADD CONSTRAINT lesson_sessions_one_owner
    CHECK (num_nonnulls(lesson_id, unit_id, item_id, topic_id, course_id, study_list_id) = 1);
-- Start-or-resume looks up the learner's open session on a list.
CREATE INDEX lesson_sessions_user_study_list_idx ON lesson_sessions (user_id, study_list_id);

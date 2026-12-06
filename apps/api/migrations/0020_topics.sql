-- Up Migration
-- FR-245 (#288): study by topic. A course's topics come from its content pack (`topics` in
-- course.yaml); authors tag word items with topic keys. Topics dropped from the pack are
-- archived, like units and lessons. Tags are content, not progress.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
CREATE TABLE topics (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id   bigint NOT NULL REFERENCES courses (id),
  key         stable_key NOT NULL UNIQUE,
  position    integer NOT NULL CHECK (position >= 0),
  title       text NOT NULL CHECK (title <> ''),
  -- What the topic grid shows beside the title (an emoji in the ja-en pack).
  icon        text NOT NULL CHECK (icon <> ''),
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX topics_course_idx ON topics (course_id);

-- FR-245, FR-221: an item's topic tags, from the pack or the item editor.
CREATE TABLE item_topics (
  item_id  bigint NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  topic_id bigint NOT NULL REFERENCES topics (id) ON DELETE CASCADE,
  PRIMARY KEY (item_id, topic_id)
);
CREATE INDEX item_topics_topic_idx ON item_topics (topic_id);

-- FR-245: a topic practice session is a lesson_sessions row for the topic (topic_id set, no
-- lesson, unit or item). It completes through the lesson completion endpoint, like a drill.
ALTER TABLE lesson_sessions
  ADD COLUMN topic_id bigint REFERENCES topics (id) ON DELETE RESTRICT,
  DROP CONSTRAINT lesson_sessions_one_owner,
  ADD CONSTRAINT lesson_sessions_one_owner
    CHECK (num_nonnulls(lesson_id, unit_id, item_id, topic_id) = 1);
-- Start-or-resume looks up the learner's open session on a topic.
CREATE INDEX lesson_sessions_user_topic_idx ON lesson_sessions (user_id, topic_id);

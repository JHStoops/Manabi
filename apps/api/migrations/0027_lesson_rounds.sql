-- Up Migration
-- FR-257 (#457): a lesson is played in rounds, and completing it takes all of them.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.

-- Content: how many rounds the lesson has. The importer and the editor set it, 3 by default for
-- vocabulary, kanji and grammar lessons (`defaultLessonRounds` in core); others have 1.
ALTER TABLE lessons ADD COLUMN rounds smallint NOT NULL DEFAULT 1
  CHECK (rounds BETWEEN 1 AND 6);
UPDATE lessons SET rounds = 3 WHERE type IN ('vocabulary', 'kanji', 'grammar');

-- Progress: the rounds done of a lesson that is not completed yet. The last round writes
-- lesson_progress and removes the row, so lesson_progress still means "completed".
-- DR-03, DR-07: content is RESTRICTed, the user's rows go with the user.
CREATE TABLE lesson_rounds (
  user_id     bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  lesson_id   bigint NOT NULL REFERENCES lessons (id) ON DELETE RESTRICT,
  rounds_done smallint NOT NULL CHECK (rounds_done BETWEEN 1 AND 6),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
CREATE INDEX lesson_rounds_lesson_idx ON lesson_rounds (lesson_id);

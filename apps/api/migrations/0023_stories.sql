-- Up Migration
-- FR-253 (#296): graded short stories for reading practice, from the content pack
-- (`stories/*.yaml`). Stories dropped from the pack are archived, like topics. Content, not
-- progress: pack import and export never touch story_progress (FR-227).
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
CREATE TABLE stories (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id           bigint NOT NULL REFERENCES courses (id),
  key                 stable_key NOT NULL UNIQUE,
  title               text NOT NULL CHECK (title <> ''),
  -- What the Stories list shows beside the title (an emoji in the ja-en pack).
  icon                text CHECK (icon <> ''),
  -- Nothing is locked (owner decision on #296): the unit after which the story fits, for the
  -- beyond notice, the story's level (its section's) and list order.
  recommended_unit_id bigint NOT NULL REFERENCES units (id),
  -- FR-230: the About page credit.
  source              text NOT NULL CHECK (source <> ''),
  licence             text NOT NULL CHECK (licence <> ''),
  url                 text CHECK (url <> ''),
  -- Comprehension questions as in the pack: [{ "prompt", "answer", "wrong": [3] }], 0 to 5.
  questions           jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(questions) = 'array'),
  archived_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stories_course_idx ON stories (course_id);

-- DR-12: a story's sentences are authored sentences rows, so tiles, clips (FR-130), tap-to-define
-- (FR-093) and the sentence editor (FR-238) work on them. They belong to one story, never feed
-- lesson, challenge or example pools, and are matched on re-import by story and text.
ALTER TABLE sentences
  ADD COLUMN story_id bigint REFERENCES stories (id),
  ADD COLUMN story_paragraph integer CHECK (story_paragraph >= 0),
  -- Reading order within the whole story.
  ADD COLUMN story_position integer CHECK (story_position >= 0),
  ADD CONSTRAINT sentences_story_place CHECK (
    (story_id IS NULL) = (story_paragraph IS NULL) AND (story_id IS NULL) = (story_position IS NULL)
  ),
  ADD CONSTRAINT sentences_story_authored CHECK (story_id IS NULL OR source IS NULL);
CREATE INDEX sentences_story_idx ON sentences (story_id, story_position)
  WHERE story_id IS NOT NULL;

-- FR-253: how far the learner has read: the furthest sentence count, never more than the story
-- has. Learner data: deleting the account deletes it; content is RESTRICTed (DR-03, DR-07).
CREATE TABLE story_progress (
  user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  story_id   bigint NOT NULL REFERENCES stories (id) ON DELETE RESTRICT,
  position   integer NOT NULL CHECK (position >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, story_id)
);

-- FR-253: a story's comprehension questions are a lesson_sessions row for the story (story_id
-- set, no other owner). It completes through the lesson completion endpoint with drill XP.
-- Units merged in parallel (#295, #316) may also rebuild this constraint: whichever migration
-- merges later must list every owner column that exists on main by then.
ALTER TABLE lesson_sessions
  ADD COLUMN story_id bigint REFERENCES stories (id) ON DELETE RESTRICT,
  DROP CONSTRAINT lesson_sessions_one_owner,
  ADD CONSTRAINT lesson_sessions_one_owner
    CHECK (num_nonnulls(lesson_id, unit_id, item_id, topic_id, course_id, study_list_id,
                        story_id) = 1);
-- Start-or-resume looks up the learner's open session on a story.
CREATE INDEX lesson_sessions_user_story_idx ON lesson_sessions (user_id, story_id);

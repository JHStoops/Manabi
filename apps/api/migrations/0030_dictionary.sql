-- Up Migration
-- FR-263, FR-264 (#517): the full dictionary behind a course's words (JMdict for Japanese), for
-- looking any word up and listing the words of a character. Reference data, not items: nothing
-- here is taught, reviewed or counted as progress, and an import may replace or delete rows.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
CREATE TABLE dictionary_entries (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id       bigint NOT NULL REFERENCES courses (id),
  -- The entry's id in its dataset (JMdict ent_seq).
  source_id       text NOT NULL CHECK (source_id <> ''),
  written         text NOT NULL CHECK (written <> ''),
  reading         text NOT NULL CHECK (reading <> ''),
  -- dictionaryDataSchema in core: other spellings and readings, and the senses.
  data            jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  -- The dataset marks it as a common word.
  common          boolean NOT NULL,
  -- Every sense is vulgar or derogatory: found only by its exact form.
  crude           boolean NOT NULL,
  -- The logographic characters of its spellings (Japanese: kanji).
  characters      text[] NOT NULL,
  -- Its meanings, folded by the plugin's searchKey.
  meanings        text[] NOT NULL,
  -- The words of its meanings, for a search that matches part of one.
  meaning_words   tsvector NOT NULL,
  UNIQUE (course_id, source_id)
);
CREATE INDEX dictionary_entries_characters_idx ON dictionary_entries USING gin (characters);
CREATE INDEX dictionary_entries_meanings_idx ON dictionary_entries USING gin (meanings);
CREATE INDEX dictionary_entries_meaning_words_idx ON dictionary_entries USING gin (meaning_words);

-- One row per form, for exact and prefix search of any length (a trigram index needs 3 characters).
CREATE TABLE dictionary_forms (
  entry_id bigint NOT NULL REFERENCES dictionary_entries (id) ON DELETE CASCADE,
  form     text NOT NULL,
  PRIMARY KEY (entry_id, form)
);
CREATE INDEX dictionary_forms_form_idx ON dictionary_forms (form text_pattern_ops);

-- The course words an entry stands for: they give it its level and its link to the word page.
CREATE TABLE dictionary_items (
  item_id  bigint PRIMARY KEY REFERENCES items (id) ON DELETE CASCADE,
  entry_id bigint NOT NULL REFERENCES dictionary_entries (id) ON DELETE CASCADE
);
CREATE INDEX dictionary_items_entry_idx ON dictionary_items (entry_id);

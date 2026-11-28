-- Up Migration
-- FR-041, FR-048 (#270): items an author adds to a lesson as refreshers, in order. They are items
-- taught in earlier lessons, re-presented on a refresher card; a separate table so the taught-items
-- queries over lesson_items never count a refresher as newly taught (owner decision on #270).
-- Content rows only; no progress table is touched.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
CREATE TABLE lesson_refresher_items (
  lesson_id bigint NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
  item_id   bigint NOT NULL REFERENCES items (id),
  position  integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (lesson_id, item_id),
  CONSTRAINT lesson_refresher_items_lesson_position_key UNIQUE (lesson_id, position)
);
CREATE INDEX lesson_refresher_items_item_idx ON lesson_refresher_items (item_id);

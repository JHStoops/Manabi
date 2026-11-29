-- Up Migration
-- FR-229 (#305, decided in #287): report pins move to the new model. A pin is sorted once at API
-- start (`sortReportPins`, which needs the language plugin): an isolated question's answers move
-- to the item's alsoAccepted and the pin goes, a sentence pin is re-keyed by sentence and item,
-- and a pin that also has other author edits is kept and marked for review in the authoring
-- inbox. NULL marks a pin not sorted yet; rows added from now on start sorted (false).
-- Content rows only; no progress table is touched.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
ALTER TABLE exercises
  ADD COLUMN needs_review boolean
    CONSTRAINT exercises_needs_review_only_pins CHECK (needs_review IS NOT TRUE OR origin = 'pinned');

UPDATE exercises SET needs_review = false WHERE origin <> 'pinned';

ALTER TABLE exercises ALTER COLUMN needs_review SET DEFAULT false;

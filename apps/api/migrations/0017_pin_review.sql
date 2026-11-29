-- Up Migration
-- FR-229 (#305, decided in #287): report pins move to the new model. A pin is sorted once at API
-- start (`sortReportPins`, which needs the language plugin): an isolated question's answers move
-- to the item's alsoAccepted and the pin goes, a sentence pin is re-keyed by sentence and item,
-- and a pin that cannot be moved without losing an author's edit is kept and listed for review
-- in the authoring inbox, with why: `edited` (more than added answers), `no_item` (its item is
-- unknown) or `no_sentence` (its sentence is gone). `none`: nothing to review. NULL marks a pin
-- not sorted yet; rows added from now on start at `none`.
-- Content rows only; no progress table is touched.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
ALTER TABLE exercises
  ADD COLUMN pin_review text
    CONSTRAINT exercises_pin_review_reason
      CHECK (pin_review IN ('none', 'edited', 'no_item', 'no_sentence'))
    CONSTRAINT exercises_pin_review_only_pins
      CHECK (pin_review IS NULL OR pin_review = 'none' OR origin = 'pinned');

UPDATE exercises SET pin_review = 'none' WHERE origin <> 'pinned';

ALTER TABLE exercises ALTER COLUMN pin_review SET DEFAULT 'none';

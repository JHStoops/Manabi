-- Up Migration
-- #341: the familiar-items achievement looks up each item's latest manual reset or retire. Without
-- this index PostgreSQL read the learner's whole review_log range once per item (about 1.3 s for
-- 1,000 items). Manual entries are rare, so the partial index is tiny. The query names the two
-- types as literals so the planner can prove the predicate (see familiarItems).
-- NFR-52: forward-only. This file has no Down Migration section on purpose.

CREATE INDEX review_log_manual_idx ON review_log (user_id, item_id, id)
  WHERE exercise_type IN ('manual_reset', 'manual_retire');

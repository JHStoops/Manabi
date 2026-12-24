-- Up Migration
-- NFR-01, NFR-02: indexes for the queries that scanned most of a table on a full-size course
-- (docs/perf/2026-12-report.md).
-- NFR-52: forward-only. This file has no Down Migration section on purpose.

-- FR-056, FR-092: the sentences a grammar point was detected in (item pages, lesson sessions).
CREATE INDEX sentences_grammar_idx ON sentences USING gin (grammar);

-- FR-055, FR-058: whether something was awarded before, and which unit challenges were completed.
-- Its first two columns serve everything the index it replaces did.
CREATE INDEX xp_events_user_course_reason_idx ON xp_events (user_id, course_id, reason, ref_id);
DROP INDEX xp_events_user_course_idx;

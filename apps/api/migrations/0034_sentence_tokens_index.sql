-- Up Migration
-- NFR-01, FR-271: the sentences with a tile of a given base form (a dictionary word page's examples).
-- NFR-52: forward-only. This file has no Down Migration section on purpose.

CREATE INDEX sentences_tokens_idx ON sentences USING gin (tokens jsonb_path_ops);

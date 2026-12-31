-- Up Migration
-- FR-263, FR-130: a dictionary entry no course word stands for has a clip of its own; its
-- owner_id points at dictionary_entries.id.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
ALTER TABLE audio_assets DROP CONSTRAINT audio_assets_owner_type_check;
ALTER TABLE audio_assets
  ADD CONSTRAINT audio_assets_owner_type_check CHECK (owner_type IN ('item', 'sentence', 'entry'));

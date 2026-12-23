-- Up Migration
-- FR-165 (#510): the Japanese course now goes on to N2 and N1 (6 levels, 23 sections), so the
-- course achievements do too. The section steps are its totals after N3, N2 and N1.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
INSERT INTO achievements (key, group_key, metric, threshold, title) VALUES
  ('sections_12', 'course', 'sections_completed', 12, '12 sections complete'),
  ('sections_17', 'course', 'sections_completed', 17, '17 sections complete'),
  ('sections_23', 'course', 'sections_completed', 23, '23 sections complete'),
  ('levels_5', 'course', 'levels_completed', 5, '5 levels complete'),
  ('levels_6', 'course', 'levels_completed', 6, '6 levels complete');

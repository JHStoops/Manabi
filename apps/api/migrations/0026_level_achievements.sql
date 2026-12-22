-- Up Migration
-- FR-165 (#449, owner decision 2026-12-22): a level can span several sections, so completing a
-- whole level has its own achievements, and sections get more steps for the longer path.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.
INSERT INTO achievements (key, group_key, metric, threshold, title) VALUES
  ('sections_6', 'course', 'sections_completed', 6, '6 sections complete'),
  ('sections_8', 'course', 'sections_completed', 8, '8 sections complete'),
  ('sections_10', 'course', 'sections_completed', 10, '10 sections complete'),
  ('levels_1', 'course', 'levels_completed', 1, 'First level complete'),
  ('levels_2', 'course', 'levels_completed', 2, '2 levels complete'),
  ('levels_3', 'course', 'levels_completed', 3, '3 levels complete'),
  ('levels_4', 'course', 'levels_completed', 4, '4 levels complete');

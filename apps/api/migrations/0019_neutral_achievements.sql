-- Up Migration
-- FR-165 (#272, owner decisions 2026-11-28 and 2026-12-01): one system-wide, language-neutral
-- achievement set. Content achievements (characters, words, grammar, sections, drawing) are
-- earned once per language; streak and effort ones once per account. Item roles in metric
-- arguments ('characters', 'words', 'grammar') map to item types through the language plugin's
-- `achievementItemTypes`. Existing unlocks are kept: content ones are attached to Japanese (the
-- only language so far), account-wide ones are unchanged.
-- NFR-52: forward-only. This file has no Down Migration section on purpose.

-- #272: a per-language unlock names its language (a course's target_lang); an account-wide one
-- has none. Unique per user, achievement and language, NULL counting as one value.
ALTER TABLE user_achievements ADD COLUMN language text CHECK (language ~ '^[a-z]{2,3}$');
ALTER TABLE user_achievements DROP CONSTRAINT user_achievements_pkey;

ALTER TABLE achievements DROP CONSTRAINT achievements_group_key_known;

INSERT INTO achievements (key, group_key, metric, threshold, title) VALUES
  ('characters_10', 'characters', 'familiar_items:characters', 10, '10 characters at Familiar'),
  ('characters_50', 'characters', 'familiar_items:characters', 50, '50 characters at Familiar'),
  ('characters_100', 'characters', 'familiar_items:characters', 100, '100 characters at Familiar'),
  ('characters_300', 'characters', 'familiar_items:characters', 300, '300 characters at Familiar'),
  ('characters_650', 'characters', 'familiar_items:characters', 650, '650 characters at Familiar'),
  ('sections_1', 'course', 'sections_completed', 1, 'First section complete'),
  ('sections_2', 'course', 'sections_completed', 2, '2 sections complete'),
  ('sections_3', 'course', 'sections_completed', 3, '3 sections complete'),
  ('sections_4', 'course', 'sections_completed', 4, '4 sections complete');

UPDATE achievements SET group_key = 'words', metric = 'familiar_items:words'
 WHERE key IN ('words_100', 'words_500', 'words_1000', 'words_3000');

-- Kanji unlocks become the matching character unlocks (Japanese characters count kanji only).
UPDATE user_achievements SET achievement_key = 'characters_' || substr(achievement_key, 7)
 WHERE achievement_key IN ('kanji_10', 'kanji_50', 'kanji_100', 'kanji_300', 'kanji_650');

UPDATE user_achievements SET language = 'ja'
 WHERE achievement_key IN ('characters_10', 'characters_50', 'characters_100', 'characters_300',
                           'characters_650', 'words_100', 'words_500', 'words_1000',
                           'words_3000', 'grammar_10', 'grammar_50', 'grammar_100', 'drawn_100');

-- A learner who completed k of Kana, N5, N4 and N3 keeps k section unlocks, earned (and seen)
-- when the k-th of those was.
INSERT INTO user_achievements (user_id, achievement_key, language, earned_at, seen_at)
SELECT user_id, 'sections_' || n, 'ja', earned_at, seen_at
  FROM (SELECT user_id, earned_at, seen_at,
               row_number() OVER (PARTITION BY user_id ORDER BY earned_at, achievement_key) AS n
          FROM user_achievements
         WHERE achievement_key IN ('section_kana', 'section_n5', 'section_n4', 'section_n3')) s;
DELETE FROM user_achievements
 WHERE achievement_key IN ('section_kana', 'section_n5', 'section_n4', 'section_n3');

DELETE FROM achievements
 WHERE key IN ('kanji_10', 'kanji_50', 'kanji_100', 'kanji_300', 'kanji_650', 'section_kana',
               'section_n5', 'section_n4', 'section_n3');

ALTER TABLE achievements
  ADD CONSTRAINT achievements_group_key_known
    CHECK (group_key IN ('streak', 'characters', 'words', 'grammar', 'course', 'effort',
                         'drawing'));

ALTER TABLE user_achievements
  ADD CONSTRAINT user_achievements_unique
    UNIQUE NULLS NOT DISTINCT (user_id, achievement_key, language);

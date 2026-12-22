# Learner export format

`GET /api/v1/me/export` returns the signed-in user's data as one JSON document, downloaded as `manabi-export.json` (FR-008, DR-10). Profile → Data → "Export my progress" in the web app calls it. The Zod schema `accountExportSchema` in `packages/core/src/accountExport.ts` is authoritative; the OpenAPI document (`/api/v1/openapi.json`) carries it as JSON Schema. A change to the format bumps `version` and updates this file.

Rows name courses, lessons and items by their stable keys (`ja-en`, `ja-en:n5:u1:l1`, `ja:kanji:水`), never by database id. Timestamps are ISO 8601 in UTC (`2026-12-04T09:30:00.000Z`); dates are `YYYY-MM-DD` in the learner's time zone. Lists are oldest first, or by key where there is no time.

## Top level

| Field | Type | Meaning |
| --- | --- | --- |
| `format` | `"manabi-export"` | Marks the file |
| `version` | `4` | Format version (2 added `studyLists`, 3 added `storyProgress`, 4 added `lessonRounds`) |
| `exportedAt` | timestamp | When the export was made |
| `profile` | object | The account |
| `settings` | object | Learner settings |
| `courses` | array | Enrolled courses |
| `lessonProgress` | array | Completed lessons |
| `lessonRounds` | array | Lessons with some of their rounds done, not completed yet |
| `itemStages` | array | Review stage of each item facet |
| `xpHistory` | array | Every XP award |
| `notes` | array | Private notes on items |
| `studyLists` | array | The learner's study lists |
| `storyProgress` | array | How far the learner has read each story |

## `profile`

| Field | Type | Meaning |
| --- | --- | --- |
| `username` | string | Sign-in name |
| `displayName` | string | Name shown to others |
| `email` | string or null | Email address |
| `role` | `"learner"` or `"admin"` | Account type |
| `timeZone` | string | IANA time zone, for example `Asia/Tokyo` |
| `createdAt` | timestamp | When the account was created |

## `settings`

The learner settings exactly as `GET /api/v1/me` returns them (`learnerSettingsSchema` in `packages/core/src/settings.ts`): daily goal, caps, display, sound, motion and social settings, with defaults filled in.

## `courses[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `course` | key | The course |
| `startedAt` | timestamp | When the learner enrolled |
| `totalXp` | integer | XP earned in the course |
| `level` | integer | Course level from that XP |

## `lessonProgress[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `lesson` | key | The lesson |
| `completedAt` | timestamp | First completion |
| `bestAccuracy` | integer 0 to 100 | Best accuracy, in percent |
| `timesCompleted` | integer | How often it was completed |

## `lessonRounds[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `lesson` | key | The lesson |
| `roundsDone` | integer | Rounds done so far |
| `updatedAt` | timestamp | When the last of them was done |

## `itemStages[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `item` | key | The item |
| `facet` | string | What is reviewed, for example `meaning` or `reading` |
| `stage` | integer 1 to 8 | Review stage; 8 is retired |
| `dueAt` | timestamp or null | Next review; null when retired |
| `lastReviewedAt` | timestamp or null | Last review |
| `correctCount` | integer | Correct answers |
| `wrongCount` | integer | Wrong answers |

## `xpHistory[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `course` | key | Course the XP counts toward |
| `amount` | integer | XP awarded |
| `baseAmount` | integer | XP before the booster multiplier |
| `multiplier` | number | Booster multiplier, 1 when none |
| `reason` | string | Why, for example `lesson_new` or `review_correct` |
| `earnedAt` | timestamp | When it was earned |
| `localDate` | date | The learner's day it counts for |

## `notes[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `item` | key | The item the note is on |
| `body` | string | The note |
| `updatedAt` | timestamp | Last change |

## `studyLists[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `course` | key | The course the list belongs to |
| `name` | string | The list's name |
| `createdAt` | timestamp | When the list was made |
| `items` | array of keys | The list's items, oldest added first |

## `storyProgress[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `story` | key | The story |
| `position` | integer | Sentences read, the furthest reached (all of them when finished) |
| `updatedAt` | timestamp | Last change |

## Example

```json
{
  "format": "manabi-export",
  "version": 4,
  "exportedAt": "2026-12-04T09:30:00.000Z",
  "profile": {
    "username": "ann",
    "displayName": "Ann",
    "email": "ann@example.com",
    "role": "learner",
    "timeZone": "Asia/Tokyo",
    "createdAt": "2026-11-20T08:00:00.000Z"
  },
  "settings": { "dailyGoal": 20, "...": "..." },
  "courses": [{ "course": "ja-en", "startedAt": "2026-11-20T08:05:00.000Z", "totalXp": 15, "level": 1 }],
  "lessonProgress": [
    { "lesson": "ja-en:n5:u1:l1", "completedAt": "2026-11-20T08:20:00.000Z", "bestAccuracy": 90, "timesCompleted": 1 }
  ],
  "lessonRounds": [{ "lesson": "ja-en:n5:u1:l2", "roundsDone": 1, "updatedAt": "2026-11-20T08:30:00.000Z" }],
  "itemStages": [
    {
      "item": "ja:kanji:水",
      "facet": "meaning",
      "stage": 2,
      "dueAt": "2026-11-21T08:20:00.000Z",
      "lastReviewedAt": "2026-11-20T08:20:00.000Z",
      "correctCount": 1,
      "wrongCount": 0
    }
  ],
  "xpHistory": [
    {
      "course": "ja-en",
      "amount": 15,
      "baseAmount": 10,
      "multiplier": 1.5,
      "reason": "lesson_new",
      "earnedAt": "2026-11-20T08:20:00.000Z",
      "localDate": "2026-11-20"
    }
  ],
  "notes": [{ "item": "ja:kanji:水", "body": "Three drops into a river", "updatedAt": "2026-11-20T08:25:00.000Z" }],
  "studyLists": [
    { "course": "ja-en", "name": "Tricky kanji", "createdAt": "2026-11-21T10:00:00.000Z", "items": ["ja:kanji:水"] }
  ],
  "storyProgress": [{ "story": "ja-en:n5:story-1", "position": 4, "updatedAt": "2026-11-22T09:00:00.000Z" }]
}
```

## Deleting an account

`DELETE /api/v1/me` with `{ "password": "..." }` deletes the account (FR-008, DR-07): its sessions, progress, review log, XP history, notes, study lists, story progress, follows and nudges go with it, its answer reports stay without the reporter, and the invite it accepted forgets the email address. The only enabled admin cannot delete their own account (409); make another admin first.

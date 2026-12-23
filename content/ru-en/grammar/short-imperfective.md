---
key: ru:grammar:short-imperfective
level: A2
pattern: обы́чно, ча́сто, всегда́
meaning: the verb for habits
themes:
  - verbs
  - aspect
  - time
formation:
  - wordType: a habit
    form: обы́чно, ча́сто, всегда́, ка́ждый день + imperfective
    example: Обы́чно я просыпа́юсь ра́но.
  - wordType: one time
    form: сего́дня, вчера́, вдруг + perfective
    example: Сего́дня я просну́лся по́здно.
  - wordType: a habit in the past
    form: ра́ньше + imperfective
    example: Ра́ньше я просыпа́лся по́здно.
  - wordType: it is time to
    form: пора́ + infinitive
    example: Пора́ встава́ть!
detection:
  - - base: обычно
    - pos:
        - verb
        - imperfective
  - - base: часто
    - pos:
        - verb
        - imperfective
  - - base: пора
    - pos:
        - verb
        - infinitive
---

The little words of time tell you which verb of a pair to choose.

With **обы́чно** (usually), **ча́сто, иногда́, всегда́, никогда́, ка́ждый день** the action is repeated, so the verb is imperfective, in every tense:

- Обы́чно я **просыпа́юсь** в семь. I usually wake up at seven.
- Ра́ньше я **просыпа́лся** в шесть. I used to wake up at six.

For one morning, one evening, one time, use the perfective:

- Сего́дня я **просну́лся** в во́семь. Today I woke up at eight.
- Он **опозда́л** на уро́к. He was late for the lesson.

**Ра́ньше** means "earlier" and also "before, in former times"; **по́зже** is "later".

**Пора́** + imperfective infinitive is "it is time to": **Пора́ встава́ть! Мне пора́ идти́.**

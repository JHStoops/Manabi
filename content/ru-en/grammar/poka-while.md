---
key: ru:grammar:poka-while
level: A2
pattern: когда́ мы отдыха́ли
meaning: what was going on
themes:
  - verbs
  - aspect
  - past
formation:
  - wordType: background
    form: когда́ + imperfective
    example: Когда́ мы отдыха́ли, шёл дождь.
  - wordType: two actions at once
    form: imperfective, imperfective
    example: Я чита́л, а он спал.
  - wordType: an event in the middle
    form: imperfective, perfective
    example: Когда́ я спал, он ушёл.
  - wordType: one after the other
    form: perfective, perfective
    example: Когда́ он пришёл, мы пое́ли.
detection:
  - - base: когда
    - pos:
        - pronoun
    - pos:
        - verb
        - past
        - imperfective
---

In a story the two aspects do different jobs.

- The **imperfective** paints the background: what was going on.
- The **perfective** moves the story on: what happened.

Put them together with **когда́**:

- Когда́ мы **гуля́ли**, **шёл** дождь. While we were walking, it was raining. (two backgrounds)
- Когда́ мы **гуля́ли**, я **встре́тил** дру́га. While we were walking, I met a friend. (background, event)
- Когда́ мы **встре́тились**, мы **пошли́** в кафе́. When we met, we went to a café. (event, event)

English often marks the background with "-ing". That is a good hint, but not a rule: **Он ча́сто гуля́л** is "he often walked".

**Пока́** with an imperfective is another word for "while": **Пока́ я гото́вил, она́ чита́ла.**

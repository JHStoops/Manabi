---
key: es:grammar:verbs-of-change-intro
level: A2
pattern: se hizo famoso, se volvió loco
meaning: becoming
themes:
  - verbs
  - adjectives
  - past
formation:
  - wordType: a mood, for a while
    form: ponerse + adjective
    example: Se puso triste.
  - wordType: a lasting change of character
    form: volverse + adjective
    example: Se volvió loco.
  - wordType: by effort, choice, or by itself
    form: hacerse + noun, adjective
    example: Se hizo médica.
  - wordType: a result, how you end up
    form: quedarse + adjective
    example: Se quedó solo.
  - wordType: after a long way
    form: llegar a ser + noun
    example: Llegó a ser rey.
  - wordType: from one thing to another
    form: convertirse en + noun
    example: Se convirtió en rana.
detection:
  - - base: volver
      pos:
        - verb
        - preterite
    - pos:
        - adjective
  - - base: hacer
      pos:
        - verb
        - preterite
    - pos:
        - adjective
  - - base: quedar
      pos:
        - verb
    - pos:
        - adjective
  - - surface: convirtió
    - surface: en
related:
  - es:grammar:ponerse-adjective
  - es:grammar:emotions-preterite
  - es:grammar:preterite-stem
---

English has "become", "get", "go" and "turn". Spanish has no single verb for all of them; it asks **what kind** of change it was.

- **ponerse**, a mood or a color, soon over: **Se puso roja**, "She went red".
- **volverse**, the character, often for good: **Se volvió loco**, "He went crazy".
- **hacerse**, a job, a belief, money, age: **Se hizo rica**, "She got rich"; **Se hizo monje**.
- **quedarse**, the state you are left in: **Se quedó ciego**, "He went blind"; **Me quedé sin dinero**, "I was left with no money".
- **llegar a ser**, after much time or work: **Llegó a ser presidente**, "He became president in the end".
- **convertirse en**, a complete change: **El príncipe se convirtió en un animal**.

They are nearly always in the simple past, because you look at the moment of change.

At this level, understand them all, and use **ponerse** and **hacerse** yourself.

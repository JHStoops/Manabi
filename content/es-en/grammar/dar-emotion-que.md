---
key: es:grammar:dar-emotion-que
level: B1
pattern: me da miedo que…
meaning: it scares me that
themes:
  - subjunctive
  - feelings
formation:
  - wordType: it scares me that
    form: me da miedo que + subjunctive
    example: Me da miedo que caigas.
  - wordType: it makes me angry, sad
    form: me da rabia, pena que
    example: Me da rabia que mienta.
  - wordType: it embarrasses me that
    form: me da vergüenza que
    example: Me da vergüenza que lo sepan.
  - wordType: I don't care whether
    form: me da igual que
    example: Me da igual que venga.
  - wordType: I'm looking forward to, thrilled that
    form: me hace ilusión que
    example: Me hace ilusión que vengas.
  - wordType: one person
    form: infinitive
    example: Me da miedo volar.
detection:
  - - surface: miedo
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: rabia
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: pena
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: igual
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:dar-emotion
  - es:grammar:subjunctive-emotion
  - es:grammar:esperar-que
---

You know **me da miedo** and **me da pena** with a noun or an infinitive. When somebody **else** does it, add **que** and the subjunctive.

- Me da miedo volar. Flying scares me.
- Me da miedo que vueles con esta tormenta. It scares me that you are flying in this storm.

The person with the feeling is **me, te, le, nos, les**:

- A mi madre le da pena que vivamos tan lejos. My mother feels sad that we live so far away.
- A Pablo le da rabia que sus vecinos hagan ruido. It makes Pablo furious that his neighbors make noise.

**Me da igual que** is "I don't care if": **Me da igual que se enoje**.

**Me hace ilusión** is a lovely expression with no good English translation. It is what a child feels before a birthday: **Me hace mucha ilusión que vengas**, "I'm so excited that you're coming". It is used mostly in Spain; in Latin America people say **me emociona que**.

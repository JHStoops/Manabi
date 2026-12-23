---
key: es:grammar:mientras-gerund
level: A2
pattern: canta mientras cocina, cocina cantando
meaning: two things at once
themes:
  - verbs
  - time
  - connecting
formation:
  - wordType: one person
    form: verb + gerund
    example: Cocina cantando.
  - wordType: one or two persons
    form: mientras + verb
    example: Canta mientras cocina.
  - wordType: in the past
    form: imperfect + mientras + imperfect
    example: Leía mientras él tocaba.
  - wordType: how
    form: gerund
    example: Aprendí escuchando.
  - wordType: not "after a preposition"
    form: antes de, sin + infinitive
    example: sin mirar
detection:
  - - surface: mientras
    - pos:
        - verb
  - - pos:
        - verb
        - present
    - pos:
        - verb
        - gerund
related:
  - es:grammar:gerund-while
  - es:grammar:aunque-mientras
  - es:grammar:present-progressive
  - es:grammar:sin-infinitive
---

When one person does two things at the same time, the second can be a **-ndo** form.

- Cocina escuchando la radio. She cooks listening to the radio.
- Salieron del concierto cantando. They left the concert singing.

The same with **mientras** and a normal verb: **Cocina mientras escucha la radio**.

If there are two different people, only **mientras** works: **Yo ensayo mientras los niños duermen**, "I rehearse while the children are asleep".

In the past, both verbs are usually in the imperfect: **Ella cantaba mientras él tocaba el piano**.

The **-ndo** form also says **how** you do something: **Aprendí español escuchando canciones**, "I learned Spanish by listening to songs". English needs "by"; Spanish needs nothing.

It is never a noun. "Singing is fun" is **Cantar es divertido**, and "without singing" is **sin cantar**.

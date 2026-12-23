---
key: es:grammar:impersonal-se-review
level: B2
pattern: se dice que, se le considera
meaning: se in reports
themes:
  - pronouns
  - style
  - verbs
formation:
  - wordType: himself, each other
    form: se + verb
    example: Se mira. Se escriben.
  - wordType: instead of le
    form: se + lo, la
    example: Se lo di.
  - wordType: 'things done: verb agrees'
    form: se + verb + thing(s)
    example: Se venden pisos.
  - wordType: 'people as object: singular'
    form: se + singular verb + a + people
    example: Se castigó a los culpables.
  - wordType: 'people in general: singular'
    form: se + singular verb
    example: Aquí se vive bien.
  - wordType: it happened to me
    form: se + me, te, le + verb
    example: Se me cayó.
detection:
  - - surface: se
    - pos:
        - verb
    - surface: a
  - - surface: se
    - surface: me
  - - surface: se
    - surface: le
  - - surface: se
    - surface: lo
related:
  - es:grammar:accidental-se
  - es:grammar:reflexive-change-meaning
  - es:grammar:estar-passive
---

One little word, six jobs. Ask who does the action.

**The person does it to himself or to each other:** **Se** defiende. **Se** odian.

**It stands for le or les** before **lo, la, los, las**: **Se lo** explicaron al ministro.

**Nobody says who.** Here are the two that politicians love:

- With things, the verb agrees: **Se aprobaron** dos leyes. Two laws were passed.
- With definite people, there is **a**, and the verb stays singular: **Se detuvo a** los dos ministros. The two ministers were arrested.

Why? Because **Se detuvieron los ministros** would mean that they stopped.

**People in general:** **Se dice** que habrá elecciones. En este país **se come** tarde. With **ser** or a reflexive verb it needs care: **uno se acostumbra**, never **se se acostumbra**.

**It happened, sorry:** **Se nos olvidó** votar. We forgot to vote.

In the passive with **se**, do not add **por** and the person: say **La ley fue aprobada por el senado**.

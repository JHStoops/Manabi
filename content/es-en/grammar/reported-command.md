---
key: es:grammar:reported-command
level: B1
pattern: me dijo que fuera
meaning: reporting an order or request
themes:
  - reported speech
  - subjunctive
  - commands
formation:
  - wordType: order now
    form: dice que + present subjunctive
    example: Dice que vengas.
  - wordType: order then
    form: dijo que + past subjunctive
    example: Dijo que vinieras.
  - wordType: request
    form: pidió que + past subjunctive
    example: Me pidió que cantara.
  - wordType: forbidden
    form: prohibió que / prohibió + infinitive
    example: Me prohibió salir.
  - wordType: advice
    form: aconsejó, recomendó que
    example: Me aconsejó que esperara.
  - wordType: not an order
    form: dijo que + indicative
    example: Dijo que venías.
detection:
  - - surface: dijo
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: pidió
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: dijeron
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:imperfect-subjunctive
  - es:grammar:reported-past
  - es:grammar:pedir-que
---

A command is a wish of the speaker, so when you report it, it becomes a subjunctive. Later, in the past, it becomes the past subjunctive.

- “¡Ven!” → Me dice que **vaya**. → Me dijo que **fuera**. He told me to go.
- “No corras.” → Me dijo que no **corriera**. She told me not to run.
- “Ayúdame, por favor.” → Me pidió que la **ayudara**. She asked me to help her.

English uses "told me **to**…", Spanish **que**.

Compare a piece of news and an order, which differ only in the second verb:

- Dijo que **llegaba** temprano. He said he was arriving early.
- Dijo que **llegara** temprano. He said I should arrive early.

**Mandar, prohibir, permitir** and **dejar** can also take the infinitive: **Le prohibieron fumar**, "They forbade him to smoke".

Remember that **venir** often turns into **ir** when it is told from another place: "¡Ven!" → **que fuera**.

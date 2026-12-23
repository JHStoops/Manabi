---
key: es:grammar:reported-past
level: B1
pattern: dijo que venía
meaning: reporting what someone said
themes:
  - reported speech
  - past
formation:
  - wordType: present → imperfect
    form: “Vengo”
    example: Dijo que venía.
  - wordType: simple past, perfect → pluperfect
    form: “Vine”, “he venido”
    example: Dijo que había venido.
  - wordType: future → conditional
    form: “Vendré”
    example: Dijo que vendría.
  - wordType: imperfect stays
    form: “Vivía aquí”
    example: Dijo que vivía aquí.
  - wordType: time and place words
    form: hoy → ese día; mañana → al día siguiente; aquí → allí
    example: al día siguiente
  - wordType: with dice, nothing moves
    form: “Vengo”
    example: Dice que viene.
detection:
  - - surface: dijo
    - surface: que
    - pos:
        - verb
  - - surface: dijeron
    - surface: que
    - pos:
        - verb
  - - surface: dije
    - surface: que
    - pos:
        - verb
  - - surface: contó
    - surface: que
    - pos:
        - verb
related:
  - es:grammar:reported-present
  - es:grammar:reported-question
  - es:grammar:pluperfect
---

When you report later what somebody said, everything takes one step back in time.

- “**Tengo** prisa.” → Dijo que **tenía** prisa. She said she was in a hurry.
- “**Perdí** el tren.” → Dijo que **había perdido** el tren. She said she had missed the train.
- “Te **llamaré**.” → Dijo que me **llamaría**. She said she would call me.

It works almost exactly as in English: am → was, lost → had lost, will → would.

The people change too: **“Te llamaré” → que me llamaría**. And so do the words for time and place: **mañana → al día siguiente; ayer → el día anterior; aquí → allí; este → ese**.

**Que** is always there; English often drops "that".

If it is still true now, you may leave the tense: **Dijo que vive en Lima**.

Other verbs to report with: **contar, explicar, contestar, admitir, negar, prometer**.

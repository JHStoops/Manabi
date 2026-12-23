---
key: es:grammar:asi-aun-cuando
level: C1
pattern: así me maten, aun cuando, ni aunque
meaning: even if, at its strongest
themes:
  - subjunctive
  - connecting
  - style
formation:
  - wordType: even if (whatever the cost)
    form: así + subjunctive
    example: No lo haré así me maten.
  - wordType: even though, even when
    form: aun cuando + indicative / subjunctive
    example: aun cuando tenga razón
  - wordType: not even if
    form: ni aunque + subjunctive
    example: ni aunque me paguen
  - wordType: even if I had
    form: aunque, así + -ra, hubiera
    example: aunque hubiera querido
  - wordType: not for anything
    form: ni loco, ni por todo el oro del mundo
    example: Ni loca.
detection:
  - - surface: aun
    - surface: cuando
  - - surface: ni
    - surface: aunque
  - - surface: así
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:aunque-indicative-subjunctive
  - es:grammar:concession-si-bien
  - es:grammar:independent-subjunctive
---

**Aunque** gives way politely. These dig in their heels.

**Así + subjunctive**: the worst thing that you can think of will not move you.

- No pediré perdón **así me maten**. I won't apologize even if they kill me.
- Terminaré el libro **así tarde** diez años. … even if it takes me ten years.

**Ni aunque + subjunctive**, after a negative: **No volvería con él ni aunque me lo pidiera de rodillas**. "I wouldn't go back to him even if he begged me on his knees."

**Aun cuando** is for writing. With a fact, indicative: **Sonríe aun cuando está triste**, "She smiles even when she's sad". With a supposition, subjunctive: **Aun cuando fuera verdad, no lo diría**.

Do not mix up **así** as a concession with **así** as a wish. In a curse, it also takes the subjunctive: **¡Así se te caiga el pelo!** "May your hair fall out!"

In talk, a short answer does the same: **—¿Lo llamarías? —¡Ni loca!** "Not on your life!"

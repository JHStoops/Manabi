---
key: es:grammar:story-past
level: A2
pattern: mientras dormía, sonó…
meaning: what was happening and what happened
themes:
  - past
  - connecting
formation:
  - wordType: two things going on
    form: mientras + imperfect, imperfect
    example: Mientras yo leía, Ana dormía.
  - wordType: one cuts in on the other
    form: mientras + imperfect, simple past
    example: Mientras dormía, sonó el teléfono.
  - wordType: the event with cuando
    form: imperfect + cuando + simple past
    example: Dormía cuando sonó.
  - wordType: one after the other
    form: simple past, simple past
    example: Abrí la puerta y salí.
  - wordType: suddenly
    form: de pronto + simple past
    example: De pronto se apagó la luz.
detection:
  - - surface: mientras
    - pos:
        - verb
        - imperfect
  - - surface: de
    - surface: pronto
    - pos:
        - verb
        - preterite
related:
  - es:grammar:preterite-vs-imperfect
  - es:grammar:estaba-gerund
  - es:grammar:primero-luego
---

A good story needs both pasts. First paint the scene with the imperfect:

- Eran las doce. Llovía y yo estaba solo en casa. It was twelve o'clock. It was raining, and I was home alone.

Then make things happen with the simple past:

- De pronto oí un ruido. Encendí la luz y vi un gato. Suddenly I heard a noise. I turned on the light and saw a cat.

**Mientras**, "while", brings the scene, so it usually takes the imperfect: **Mientras dormía, alguien abrió la puerta**. **Cuando** often brings the event: **Dormía cuando alguien abrió la puerta**.

Two things that were going on together are both in the imperfect: **Mientras yo leía, mi hermano jugaba**.

Two events in a row are both in the simple past: **Cuando oí el ruido, encendí la luz**. First the noise, then the light.

Ask yourself: does the story take a step? Then use the simple past. **De pronto** and **entonces** nearly always say yes.

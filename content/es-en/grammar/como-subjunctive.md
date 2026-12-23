---
key: es:grammar:como-subjunctive
level: C1
pattern: como no vengas
meaning: if, as a warning
themes:
  - conditions
  - subjunctive
  - feelings
formation:
  - wordType: if (a warning)
    form: como + present subjunctive, + future
    example: Como llegues tarde, no entras.
  - wordType: if not (a threat, a fear)
    form: como no + subjunctive
    example: Como no comas, no hay postre.
  - wordType: as, since (a reason)
    form: como + indicative
    example: Como no viniste, me fui.
  - wordType: unless
    form: como no sea que; a no ser que + subjunctive
    example: como no sea que llueva
  - wordType: what if
    form: ¿y si…? + indicative, -ra
    example: ¿Y si se entera?
detection:
  - - surface: como
    - surface: no
    - pos:
        - verb
        - subjunctive
  - - surface: como
    - pos:
        - verb
        - subjunctive
  - - surface: como
    - surface: no
    - surface: sea
related:
  - es:grammar:si-present-future
  - es:grammar:si-variants
  - es:grammar:independent-subjunctive
---

One letter of difference in the verb, and **como** turns from a reason into a threat.

- **Como no vienes**, me voy sola. Since you're not coming, I'm going alone. (indicative: a reason)
- **Como no vengas**, me voy sola. If you don't come, I'm going alone! (subjunctive: a warning)

**Como + subjunctive** is an **if** with a finger raised. It is used in talk, about something that the speaker fears or forbids:

- **Como se lo digas**, no te vuelvo a hablar. If you tell him, I'll never speak to you again.
- **Como pierda** el tren, estoy perdido. If I miss the train, I'm done for.

The condition comes first. It never speaks of good things that you hope for, except with a smile: **¡Como apruebe, invito yo!**

**Como no sea** means "unless it is": **No sé qué le pasa, como no sea que está desanimado**. "I don't know what's the matter with him, unless he's feeling down."

Do not use it for polite conditions: there, stay with **si**.

---
key: es:grammar:si-variants
level: C1
pattern: si lo sé, no vengo
meaning: the present for an unreal past
themes:
  - conditions
  - past
  - style
  - verbs
formation:
  - wordType: standard
    form: si + hubiera + participle, + habría
    example: Si lo hubiera sabido, no habría venido.
  - wordType: both with hubiera
    form: si hubiera…, hubiera…
    example: Si lo hubiera sabido, no hubiera venido.
  - wordType: 'talk: present, present'
    form: si lo sé, no vengo
    example: Si lo sé, no vengo.
  - wordType: 'talk: narrow escape'
    form: si + present, + present
    example: Si no freno, lo mato.
  - wordType: 'mixed: then, now'
    form: si + hubiera…, + conditional
    example: Si hubieras estudiado, tendrías trabajo.
  - wordType: de + haber
    form: de haber + participle
    example: De haberlo sabido, …
detection:
  - - surface: si
    - surface: hubiera
    - pos:
        - verb
        - participle
  - - surface: si
    - surface: lo
    - surface: sé
  - - surface: si
    - surface: hubieras
    - pos:
        - verb
        - participle
related:
  - es:grammar:al-gerund-condition
  - es:grammar:conditional-perfect
  - es:grammar:como-subjunctive
---

What did not happen can be told in several ways.

**In writing:** **Si lo hubiera sabido, no habría venido.** "If I'd known, I wouldn't have come." In the second half, **hubiera** is equally good: **no hubiera venido**. In the first half, **habría** is an error.

**In talk, two presents:**

- **Si lo sé, no vengo.** If I'd known, I wouldn't have come.
- **Si no me avisas, me caigo.** If you hadn't warned me, I'd have fallen.

It sounds as if the scene was happening again. The situation tells you that it is past. Do not confuse it with the ordinary **Si lo sé, te aviso**.

**Mixed times.** What happened then has a result now:

- **Si hubieras dicho la verdad, ahora confiaría en ti.** If you'd told the truth, I'd trust you now.
- And the other way round: **Si no fuera tan celoso, no lo habría dejado**. If he weren't so jealous, I wouldn't have left him.

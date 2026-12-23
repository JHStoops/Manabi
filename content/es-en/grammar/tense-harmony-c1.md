---
key: es:grammar:tense-harmony-c1
level: C1
pattern: dudo que lo supiera
meaning: mixing tenses in the subjunctive
themes:
  - subjunctive
  - past
  - time
  - reported speech
formation:
  - wordType: now → now, later
    form: dudo que + present subj.
    example: Dudo que venga.
  - wordType: now → before (finished)
    form: dudo que + -ra / haya + participle
    example: Dudo que lo supiera.
  - wordType: then → then, later
    form: dudaba que + -ra
    example: Dudaba que viniera.
  - wordType: then → before that
    form: dudaba que + hubiera + participle
    example: Dudaba que hubiera venido.
  - wordType: would →
    form: me gustaría que + -ra
    example: Me gustaría que vinieras.
  - wordType: told then, still true now
    form: pidió que + present, -ra
    example: Pidió que cuidemos la Tierra.
detection:
  - - surface: que
    - surface: hubiera
    - pos:
        - verb
        - participle
  - - surface: que
    - surface: haya
    - pos:
        - verb
        - participle
  - - surface: dudo
    - surface: que
related:
  - es:grammar:perfect-vs-preterite
  - es:grammar:queria-que
  - es:grammar:future-in-the-past
  - es:grammar:subjunctive-ra-se
---

Two questions decide the tense of a subjunctive: **From when am I speaking?** and **When did the other thing happen?**

**I doubt it now.**

- …that it is or will be so: Dudo que **haya** vida allí.
- …that it was so: Dudo que **hubiera** vida allí hace mil años. / Dudo que **haya habido** vida.

**I doubted it then.**

- …that it was or would be so: Dudaba que **hubiera** vida allí.
- …that it had been so before: Dudaba que **hubiera habido** vida.

So a present in the first half and an **-ra** in the second go together perfectly well: **No creo que lo supiera**, "I don't think he knew".

**The conditional** calls for -ra: **Sería preferible que esperáramos**.

**If it still holds today**, the present may follow a past: **El astrónomo pidió que miremos el cielo esta noche**.

In parts of Latin America (the Andes, the River Plate) the present is common even after a past: **Me pidió que vaya**. In writing, use **que fuera**.

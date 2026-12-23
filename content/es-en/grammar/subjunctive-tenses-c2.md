---
key: es:grammar:subjunctive-tenses-c2
level: C2
pattern: que hubiera de ser
meaning: the subjunctive in long sentences
themes:
  - subjunctive
  - past
  - style
  - reported speech
formation:
  - wordType: main verb now, before
    form: hay, habrá, he visto → haya, haya + participle
    example: no hay quien lo niegue
  - wordType: main verb then
    form: hubo, había, habría → -ra, hubiera + participle
    example: no hubo quien lo negara
  - wordType: chain of clauses
    form: each verb looks at the one above it
    example: quería que creyera que era
  - wordType: a truth for all time
    form: past main → present or -ra
    example: negó que la Tierra gire
  - wordType: subjunctive after subjunctive
    form: aunque dijera que quizá viniera
    example: aunque dijera que…
  - wordType: inversion instead of si
    form: de ser, de haber sido; hubiera…
    example: de haber sido así
  - wordType: was to be
    form: que hubiera de + infinitive
    example: que hubiera de durar
detection:
  - - surface: que
    - surface: hubiera
    - surface: de
  - - surface: quien
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:tense-harmony-c1
  - es:grammar:sequence-of-tenses
  - es:grammar:subjunctive-ra-se
  - es:grammar:legal-future
---

In a long sentence, every subjunctive answers to **its own** main verb, not to the first one on the page.

**El profeta temía que sus fieles no creyeran que lo que había visto era verdad.**

- **temía que** → **creyeran** (subjunctive, past)
- **creyeran que** → **era** (no doubt inside: indicative)
- **lo que había visto** → indicative: a real thing

**Work from the top**: Who fears? About what? Is that a fact for the person speaking?

**There was nobody who…**: **No hubo quien lo contradijera**. "There was nobody to contradict him."

**A destiny**: **Nadie imaginaba que aquella secta hubiera de cambiar el mundo.** "…that that sect was to change the world" (**haber de** in the subjunctive).

**Two in a row**: **Le pidió que rezara para que lloviera.**

**Facts that never change** may keep the present: **Negaba que la Tierra gire** (or **girara**).

**Style**: alternate **-ra** and **-se**: **Quería que viniera y que se quedase**.

---
key: es:grammar:relative-donde-cuando
level: B1
pattern: el día en que, la época en la que
meaning: the day when
themes:
  - time
  - place
  - connecting
formation:
  - wordType: the day when, that
    form: el día (en) que
    example: el día en que llegó
  - wordType: the place where
    form: donde; en el que, en la que
    example: la casa donde nací
  - wordType: to where, from where
    form: adonde, de donde, por donde
    example: la calle por donde pasa
  - wordType: the way (in which)
    form: la forma, manera en que; como
    example: la forma en que baila
  - wordType: the reason why
    form: la razón por la que
    example: la razón por la que vine
  - wordType: when, after a comma
    form: cuando
    example: en mayo, cuando llueve
detection:
  - - surface: día
    - surface: en
    - surface: que
  - - surface: día
    - surface: que
  - - surface: donde
    - pos:
        - verb
  - - surface: por
    - surface: donde
  - - surface: forma
    - surface: en
    - surface: que
  - - surface: razón
    - surface: por
related:
  - es:grammar:el-cual-intro
  - es:grammar:relative-que-prep
  - es:grammar:quien-relative
---

"The day **when**, the place **where**, the way **how**, the reason **why**…" Spanish has a favorite answer for each.

**Time: (en) que.** Never **cuando** right after the noun.

- el día **en que** nos conocimos: the day we met
- la época **en la que** había comparsas: the time when there were carnival groups

With **día, año, vez**, people often drop the **en**: **el año que viene, el día que llegué, la última vez que te vi**.

**Place: donde**, or **en el que, en la que**.

- la calle **por donde** pasa la carroza: the street along which the float passes
- el pueblo **de donde** vengo: the village I come from

**Way: en que**, or simply **como**: **Me gusta la forma en que hablas. Me gusta como hablas.**

**Reason: por la que**, or **por que** in two words: **la razón por la que vine**.

**Cuando** is right after a comma, to add information: **en febrero, cuando es el carnaval**.

---
key: es:grammar:agree-disagree
level: B1
pattern: tienes razón, no estoy de acuerdo en que
meaning: agreeing and disagreeing
themes:
  - style
  - connecting
formation:
  - wordType: agree
    form: estar de acuerdo con + person / en + thing
    example: Estoy de acuerdo contigo.
  - wordType: agree, strongly
    form: tienes razón, por supuesto, desde luego, exacto
    example: Tienes razón.
  - wordType: in part
    form: en parte sí, pero… ; depende
    example: hasta cierto punto
  - wordType: disagree, gently
    form: no lo veo así, no comparto, no estoy tan seguro
    example: No lo veo así.
  - wordType: disagree, strongly
    form: en absoluto, de ninguna manera, qué va
    example: en absoluto
  - wordType: agree that something should be done
    form: estar de acuerdo en que + subjunctive or indicative
    example: de acuerdo en que voten
detection:
  - - surface: de
    - surface: acuerdo
    - surface: con
  - - surface: de
    - surface: acuerdo
    - surface: en
  - - surface: en
    - surface: absoluto
  - - surface: tener
    - surface: razón
  - - base: tener
      pos:
        - verb
    - surface: razón
related:
  - es:grammar:opinion-phrases-b1
  - es:grammar:tambien-tampoco
  - es:grammar:dudo-vs-creo
---

**Estar de acuerdo** is with **estar**, never **ser**; and it takes **con** a person or an idea.

- Estoy de acuerdo **contigo**. I agree with you.
- No estamos de acuerdo **con** la ley.
- Están de acuerdo **en** todo. They agree on everything.

**Tienes razón** is "you're right". A person **has** reason; only a thing **is** correct.

**Disagreeing without a fight.** A flat **no** sounds hard. Begin with what you can accept:

- Entiendo lo que dices, **pero** no lo veo así. I understand what you mean, but I don't see it that way.
- **En parte** tienes razón, **pero**…
- **No comparto** esa opinión. I don't share that opinion.

**Among friends** you hear **¡Qué va!**, "No way!", and **¡Claro que no!**

Careful with **en absoluto**. It looks like "absolutely", but it means "**not** at all": **—¿Te molesta? —En absoluto.**

If you cannot decide: **Depende**. "It depends **on**" is **depende de**.

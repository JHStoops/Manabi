---
key: es:grammar:cause-c2
level: C2
pattern: de tanto llover, por haber llegado
meaning: cause with por, de and an infinitive
themes:
  - connecting
  - verbs
  - style
formation:
  - wordType: from so much…
    form: de tanto + infinitive; de tanto/tanta + noun
    example: de tanto llover
  - wordType: from sheer
    form: de puro + adjective; de + adjective + que
    example: de puro cansado
  - wordType: tremble with, die of
    form: temblar de, morir de, llorar de + noun
    example: morir de risa
  - wordType: for having done
    form: por + (haber) infinitive
    example: por haber llegado tarde
  - wordType: out of kindness
    form: por + noun
    example: por pura curiosidad
  - wordType: with so much; what with
    form: con tanto + noun; con lo + adj. + que
    example: con lo caro que es
  - wordType: at the risk; by dint of
    form: a fuerza de, a base de + infinitive, noun
    example: a fuerza de insistir
detection:
  - - surface: de
    - surface: tanto
    - pos:
        - verb
        - infinitive
  - - surface: de
    - surface: puro
  - - surface: por
    - surface: haber
  - - surface: a
    - surface: fuerza
    - surface: de
related:
  - es:grammar:cause-effect
  - es:grammar:debido-a
  - es:grammar:infinitive-c1
  - es:grammar:connectors-c2
---

**Porque** gives a reason. These tell what **kind** of reason.

**Too much of it**: **De tanto llover, se cayó el muro.** "It rained so much that the wall fell." **De tanto café, no dormía.**

**One quality, taken to the limit**: **Lloraba de puro cansado**, "He was crying from sheer tiredness" (the adjective agrees: **de pura cansada**; many leave **puro** alone: **de puro cansada**). **No dormía de lo nerviosa que estaba.**

**What the body does**: **temblar de miedo, morirse de hambre, saltar de alegría**. With **de** the cause is inside you; **por** is outside: **murió de cáncer, murió por la patria**.

**Punishment, thanks, blame**: **por + infinitive**: **Lo multaron por aparcar mal**.

**Motive**: **por amor, por costumbre, por si acaso**.

**Persistence**: **A fuerza de repetirlo, lo aprendió**, "by dint of repeating it"; **a base de** práctica.

**What with…**: **Con el ruido que hay, no se puede pensar**. "With all this noise…"

---
key: es:grammar:adjective-prepositions
level: C1
pattern: culpable de, ajeno a, apto para
meaning: adjectives and their prepositions
themes:
  - adjectives
  - connecting
  - style
formation:
  - wordType: de
    form: culpable, capaz, digno, consciente, responsable, harto
    example: digno de confianza
  - wordType: a
    form: ajeno, contrario, sujeto, dispuesto, similar, fiel, propenso
    example: dispuesto a hablar
  - wordType: para
    form: apto, útil, suficiente, listo
    example: apto para el trabajo
  - wordType: con
    form: amable, compatible, contento, relacionado
    example: compatible con la ley
  - wordType: en
    form: experto, rico, pobre, interesado
    example: experto en leyes
  - wordType: + sentence
    form: de, a, en + que
    example: consciente de que
detection:
  - - pos:
        - adjective
    - surface: de
  - - pos:
        - adjective
    - surface: a
  - - surface: dispuesto
    - surface: a
  - - surface: culpable
    - surface: de
  - - surface: capaz
    - surface: de
related:
  - es:grammar:verbs-prepositions-b2
  - es:grammar:preposition-que
  - es:grammar:dequeismo
---

In a court every word counts, and so do the small ones that follow the adjectives.

**de**: **culpable de** homicidio, **capaz de** todo, **digno de** confianza (worthy of trust), **consciente de** su error, **responsable de** la custodia

**a**: **ajeno a** los hechos (nothing to do with the events), **sujeto a** cambios (subject to change), **dispuesto a** declarar (willing to testify), **contrario a** la ley, **fiel a** sus ideas

**para**: **apto para** menores, **útil para** la policía

**con**: **compatible con** la ley, **relacionado con** el robo

**en**: **experto en** drogas, **interesado en** el caso, **rico en** hierro

Some are false friends of English: **lleno de** (full **of**), but **casado con** (married **to**), **enamorado de** (in love **with**), **harto de** (fed up **with**), **distinto de** (different **from**).

The preposition stays before **que** and before an infinitive: **Es consciente de que mintió. Es capaz de mentir.**

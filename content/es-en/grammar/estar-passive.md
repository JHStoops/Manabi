---
key: es:grammar:estar-passive
level: B2
pattern: está hecho de, está rodeado de
meaning: 'results: estar + participle'
themes:
  - ser and estar
  - adjectives
  - verbs
formation:
  - wordType: the state that is left
    form: estar + participle
    example: La puerta está cerrada.
  - wordType: the event
    form: ser + participle
    example: La puerta fue cerrada.
  - wordType: still, already
    form: seguir, ya estar + participle
    example: sigue cerrada
  - wordType: which preposition?
    form: de, por, en, con, a
    example: rodeado de árboles
  - wordType: found in a state
    form: tener + thing + participle
    example: Tengo la mesa reservada.
  - wordType: seem, look
    form: parecer, verse + participle
    example: Se ve cansada.
detection:
  - - base: estar
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - base: seguir
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - base: tener
      pos:
        - verb
    - pos:
        - noun
    - pos:
        - verb
        - participle
related:
  - es:grammar:passive-ser
  - es:grammar:ser-passive-review
  - es:grammar:participle-adjective
  - es:grammar:llevar-participle
---

**Fue fundada** is a film; **está fundada** is a photograph. After an event, something is left: that is **estar** + participle.

- La empresa **fue vendida** en mayo. The firm was sold in May. (event)
- La empresa ya **está vendida**. The firm is sold. (state)

A **por** person usually needs **ser**. With **estar**, other prepositions describe the result:

- está **hecho de** madera, made of wood
- está **rodeado de** competidores, surrounded by
- está **cubierto de** polvo, covered with
- está **basado en** datos, based on
- está **formado por** tres socios, made up of (this one has **por**)
- está **situado en** el centro

**Seguir** + participle: **Sigue cerrado**, "It's still closed".

**Tener** + thing + participle shows that you have it ready: **Tengo las cuentas hechas**, "I have the accounts done". Here the participle agrees with the thing. Compare **he hecho las cuentas**, which never changes.

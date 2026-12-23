---
key: es:grammar:ser-estar-c1
level: C1
pattern: está hecho un artista
meaning: ser and estar in fixed uses
themes:
  - ser and estar
  - style
  - adjectives
formation:
  - wordType: has become quite a
    form: estar hecho, hecha + noun
    example: Está hecho un hombre.
  - wordType: be about to; be unmade
    form: estar por, estar sin + infinitive
    example: La casa está sin barrer.
  - wordType: be on the point; be for
    form: estar para + infinitive, noun
    example: No estoy para bromas.
  - wordType: be on it, off work
    form: estar en ello, de baja, de vuelta
    example: Estoy en ello.
  - wordType: belong; be typical
    form: ser de + person; ser muy de
    example: Eso es muy de ella.
  - wordType: happen, take place
    form: ser en + place
    example: La boda es en Lima.
detection:
  - - base: estar
      pos:
        - verb
    - surface: hecho
  - - base: estar
      pos:
        - verb
    - surface: hecha
  - - base: estar
      pos:
        - verb
    - surface: para
  - - base: estar
      pos:
        - verb
    - surface: por
    - pos:
        - verb
        - infinitive
  - - base: estar
      pos:
        - verb
    - surface: sin
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:ser-estar-advanced
  - es:grammar:ser-de-estar-en
  - es:grammar:estar-a-punto
---

You have mastered the rules. Now come the habits.

**Estar hecho un…**: what somebody has turned into, seen with surprise.

- El niño **está hecho un hombre**. The boy's a real man now.
- La cocina **está hecha un asco**. The kitchen is a disgusting mess. (The adjective agrees with the subject, not with **asco**.)

**Estar para**: to be in the mood or the right state. Mostly negative.

- **No estoy para bromas.** I'm in no mood for jokes.

**Estar por** + infinitive: still to be done (**Lo mejor está por llegar**, "The best is yet to come"), or half decided (**Estoy por irme**, "I've half a mind to leave").

**Estar sin** + infinitive: not done yet. **Los platos están sin fregar.**

**Estar en**: **Estoy en ello**, "I'm on it".

**Ser** for character and events:

- **Eso es muy de mi madre.** That's just like my mother.
- **La boda es en el jardín.** The wedding is in the garden. (an event: **ser**)

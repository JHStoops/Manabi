---
key: es:grammar:ser-passive-review
level: B1
pattern: fue fundada, se fundó
meaning: two passives for history
themes:
  - style
  - verbs
  - past
formation:
  - wordType: past event
    form: fue, fueron + participle
    example: La ciudad fue fundada.
  - wordType: with an agent
    form: por + person
    example: fue fundada por Pizarro
  - wordType: state after it
    form: estaba + participle
    example: La ciudad estaba destruida.
  - wordType: with haber
    form: ha, había sido + participle
    example: había sido destruida
  - wordType: everyday way
    form: se, or object first
    example: La fundaron en 1535.
  - wordType: participle agrees
    form: -o, -a, -os, -as
    example: los barcos fueron quemados
detection:
  - - base: ser
      pos:
        - verb
    - pos:
        - verb
        - participle
    - surface: por
  - - surface: fue
    - pos:
        - verb
        - participle
  - - surface: fueron
    - pos:
        - verb
        - participle
  - - surface: sido
    - pos:
        - verb
        - participle
related:
  - es:grammar:passive-ser
  - es:grammar:passive-se
  - es:grammar:narrative-present
---

History books are full of the passive with **ser**, for they often care more about **what** happened than **who** did it.

- La ciudad **fue fundada** en 1535. The city was founded in 1535.
- Los templos **fueron destruidos por** los conquistadores. The temples were destroyed by the conquerors.

The participle agrees with the subject, like an adjective.

**Fue or estaba?** **Fue destruida** is the event. **Estaba destruida** is what you saw when you arrived: it lay in ruins.

In speech, people choose something lighter:

- **La fundaron** en 1535. They founded it…
- **Se fundó** en 1535.
- **A la reina la** ayudó su hermano. The queen was helped by her brother.

The last one puts the known person first and repeats it with **la**.

One thing the Spanish passive cannot do: the person who **receives** something is never its subject. "He was given a sword" is **Le dieron una espada**, never **fue dado una espada**.

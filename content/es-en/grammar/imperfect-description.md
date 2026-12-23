---
key: es:grammar:imperfect-description
level: A2
pattern: era grande, había
meaning: describing the past
themes:
  - past
  - ser and estar
formation:
  - wordType: what it was like
    form: era, eran + adjective
    example: La plaza era grande.
  - wordType: where, how it felt
    form: estaba, estaban
    example: Estaba cerca del río.
  - wordType: what it had
    form: tenía, tenían + noun
    example: Tenía dos torres.
  - wordType: age
    form: tenía + years
    example: Tenía diez años.
  - wordType: the time
    form: era la, eran las
    example: Eran las ocho.
detection:
  - - base: ser
      pos:
        - verb
        - imperfect
    - pos:
        - adjective
  - - base: estar
      pos:
        - verb
        - imperfect
    - pos:
        - adjective
  - - surface: eran
    - surface: las
    - pos:
        - number
related:
  - es:grammar:imperfect
  - es:grammar:imperfect-irregular
  - es:grammar:ser-vs-estar
---

To paint a picture of the past, use the imperfect: what people and places were like, what they had, how they felt, what they thought.

- El pueblo era pequeño y tenía una sola plaza. The village was small and had only one square.
- Las casas estaban lejos de la carretera. The houses were far from the road.
- Los campesinos eran muy pobres. The farmers were very poor.

Two things nearly always go in the imperfect:

- your age: **Tenía diez años**, "I was ten years old"
- the time: **Eran las ocho**, "It was eight o'clock"

**Ser** and **estar** divide the work as in the present: **era** for what something is like, **estaba** for where it is or how it feels.

Compare **La fiesta fue divertida**: you look back at the whole party, now over. **La plaza era bonita** only describes; it does not say that anything ended.

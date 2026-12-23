---
key: es:grammar:ser-de-estar-en
level: B1
pattern: es de, está en, es en
meaning: where people, things and events are
themes:
  - ser and estar
  - place
formation:
  - wordType: origin
    form: ser de
    example: Son de Valencia.
  - wordType: where a person or thing is
    form: estar en
    example: Está en Valencia.
  - wordType: where an event happens
    form: ser en
    example: La boda es en Valencia.
  - wordType: what town it is in, as its place
    form: quedar, encontrarse, estar
    example: Queda al sur.
  - wordType: coming from (formal)
    form: proceder de, ser procedente de
    example: procedente de Lima
  - wordType: made of
    form: ser de
    example: Es de lana.
detection:
  - - base: ser
      pos:
        - verb
    - surface: de
  - - base: estar
      pos:
        - verb
    - surface: en
  - - base: ser
      pos:
        - verb
    - surface: en
  - - base: quedar
      pos:
        - verb
    - surface: en
  - - base: proceder
      pos:
        - verb
    - surface: de
related:
  - es:grammar:estar-location
---

"To be" and a place: three Spanish answers.

- Marta **es de** Cádiz. Marta is from Cádiz. (origin)
- Marta **está en** Cádiz. Marta is in Cádiz. (where she is)
- El concierto **es en** Cádiz. The concert is in Cádiz. (where it takes place)

The third surprises many learners. If you can say "takes place" in English, use **ser**: **la fiesta, la reunión, la clase, la exposición, el partido**.

Some words can be either. **La clase es en el segundo piso**: the lesson takes place there. **La clase está en el segundo piso**: the room is there.

The same with time: **La reunión es a las cinco**.

**Quedar** is the everyday verb for places that do not move: **¿Dónde queda la parada?** In formal writing, **encontrarse** and **ubicarse**.

For origin, a passport official might write **procedente de**: **el vuelo procedente de Bogotá**, "the flight from Bogotá".

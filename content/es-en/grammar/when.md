---
key: es:grammar:when
level: A1
pattern: ¿cuándo? cuando
meaning: when? and when
themes:
  - questions
  - connecting
  - time
formation:
  - wordType: question
    form: ¿Cuándo + verb?
    example: ¿Cuándo es la fiesta?
  - wordType: joining two parts
    form: cuando + verb
    example: Canto cuando estoy contento.
detection:
  - - surface: cuándo
    - pos:
        - verb
  - - surface: cuando
    - pos:
        - verb
---

**¿Cuándo?** with an accent asks "when?". The verb comes right after it: **¿Cuándo llega Ana?**

**Cuando** with no accent joins two parts of a sentence, for things that happen again and again: **Cuando estudio, no escucho música**, "When I study, I don't listen to music". The part with **cuando** can be first or second. If it is first, put a comma after it.

- ¿Cuándo es la fiesta? El sábado. When is the party? On Saturday.
- Leo cuando estoy solo. I read when I am alone.
- Cuando hay una fiesta, siempre bailamos. When there is a party, we always dance.

To ask for the hour, use **¿A qué hora?**. **¿Cuándo?** also takes a day or a month as its answer.

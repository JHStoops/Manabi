---
key: es:grammar:perfect-subjunctive
level: B2
pattern: haya llegado, hayan dicho
meaning: hoping or doubting that something has happened
themes:
  - subjunctive
  - past
  - feelings
formation:
  - wordType: yo
    form: haya + participle
    example: haya llegado
  - wordType: tú
    form: hayas + participle
    example: hayas llegado
  - wordType: él, ella, usted
    form: haya + participle
    example: haya llegado
  - wordType: nosotros
    form: hayamos + participle
    example: hayamos llegado
  - wordType: ellos, ustedes
    form: hayan + participle
    example: hayan llegado
  - wordType: or the past subjunctive, for a closed past
    form: -ra
    example: Siento que perdieras el tren ayer.
detection:
  - - surface: haya
    - pos:
        - verb
        - participle
  - - surface: hayas
    - pos:
        - verb
        - participle
  - - surface: hayan
    - pos:
        - verb
        - participle
  - - surface: hayamos
    - pos:
        - verb
        - participle
related:
  - es:grammar:alegrarse-de-que
  - es:grammar:es-verdad-vs-es-posible
  - es:grammar:cuando-haya
---

You met this form after **me alegro de que**. It goes with every opener of the subjunctive, whenever the action is **already done** (or would be by now).

- Ha llegado. → **Espero que haya llegado.** I hope he has arrived.
- Llegaron tarde. → **No creo que hayan llegado tarde.** I don't think they arrived late.

Compare the three times:

- Espero que **llegue** a tiempo. (still on the way)
- Espero que **haya llegado** a tiempo. (it is over, but I do not know)
- Esperaba que **llegara** a tiempo. (I was hoping then)

It also describes somebody you look for, by what they have done: **Busco a alguien que haya vivido en Perú**, "I'm looking for someone who has lived in Peru".

With a date in the finished past, Latin Americans often prefer the **-ra** form: **Siento que perdieras el vuelo ayer**. Both are right.

---
key: es:grammar:llevar-gerund
level: A2
pattern: llevo dos años estudiando
meaning: another way to say how long
themes:
  - time
  - verbs
formation:
  - wordType: doing something
    form: llevar + time + -ando, -iendo
    example: Llevo dos años estudiando.
  - wordType: in a place, in a job
    form: llevar + time + place
    example: Llevo un mes aquí.
  - wordType: question
    form: ¿cuánto tiempo + llevar…?
    example: ¿Cuánto tiempo llevas esperando?
  - wordType: in the past
    form: llevaba + time + -ando, -iendo
    example: Llevaba una hora esperando.
detection:
  - - base: llevar
      pos:
        - verb
        - present
    - pos:
        - number
    - pos:
        - noun
    - pos:
        - verb
        - gerund
  - - base: llevar
      pos:
        - verb
        - imperfect
    - pos:
        - number
    - pos:
        - noun
    - pos:
        - verb
        - gerund
  - - base: llevar
      pos:
        - verb
    - surface: un
    - pos:
        - noun
    - pos:
        - verb
        - gerund
  - - base: llevar
      pos:
        - verb
    - surface: una
    - pos:
        - noun
    - pos:
        - verb
        - gerund
  - - surface: tiempo
    - base: llevar
    - pos:
        - verb
        - gerund
related:
  - es:grammar:hace-que-present
  - es:grammar:present-progressive
---

You know **llevar** as "to carry" and "to wear". With a length of time it means that you have spent that time on something, and you are still doing it. It is a very common way to say "I have been doing it for…".

- Llevo dos años estudiando español. I have been studying Spanish for two years.
- ¿Cuánto tiempo llevas esperando? How long have you been waiting?
- Ana lleva tres meses en Quito. Ana has been in Quito for three months.

It means the same as **Hace dos años que estudio**. The difference is the person: **llevar** changes (**llevo, llevas, lleva**), **hace** never does.

The time goes right after **llevar**, or after the action: **Llevo estudiando dos años** is also right.

Do not add a word for "for", and do not add **estar** when you name a place: **Llevo un mes aquí**, not **Llevo un mes estando aquí**.

For the past, use the imperfect: **Llevaba una hora esperando cuando llegó el tren**, "I had been waiting for an hour when the train came".

In Mexico and some other countries you will also hear **Tengo dos años estudiando**.

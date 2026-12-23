---
key: es:grammar:para-que-sirve
level: A1
pattern: ¿para qué sirve?
meaning: what something is for
themes:
  - questions
  - verbs
formation:
  - wordType: one thing
    form: ¿Para qué sirve…?
    example: ¿Para qué sirve esta llave?
  - wordType: several things
    form: ¿Para qué sirven…?
    example: ¿Para qué sirven estos papeles?
  - wordType: answer
    form: sirve para + infinitive
    example: Sirve para abrir la puerta.
  - wordType: no use
    form: no sirve
    example: Este celular no sirve.
detection:
  - - surface: para
    - surface: qué
    - base: servir
      pos:
        - verb
  - - base: servir
      pos:
        - verb
    - surface: para
related:
  - es:grammar:para-infinitive
  - es:grammar:stem-i
---

You know **servir** as "to serve" food. With **para**, it says what a thing is for: **¿Para qué sirve esta llave?**, "What is this key for?" The answer is **Sirve para** and the dictionary form of a verb.

- Sirve para abrir la oficina. It is for opening the office.
- Estos datos sirven para mejorar el producto. This data is used to improve the product.
- ¿Para qué sirven las reuniones? What are meetings for?

The verb agrees with the thing: **sirve** for one, **sirven** for more. The **e** of **servir** becomes **i**.

On its own, **no sirve** means that a thing does not work or is no use: **Mi celular no sirve**, "My cell phone doesn't work".

Compare **¿Por qué?**, which asks for a reason. **¿Para qué?** asks for a purpose.

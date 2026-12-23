---
key: es:grammar:seguir-gerund-more
level: B1
pattern: sigo pensando, voy entendiendo
meaning: going on, little by little
themes:
  - verbs
  - time
formation:
  - wordType: still doing
    form: seguir, continuar + gerund
    example: Sigo pensando.
  - wordType: still not doing
    form: seguir sin + infinitive
    example: Sigue sin entender.
  - wordType: little by little
    form: ir + gerund
    example: Voy entendiendo.
  - wordType: over the years up to now
    form: venir + gerund
    example: Vengo diciéndolo.
  - wordType: for how long
    form: llevar + time + gerund
    example: Llevo un año estudiando.
  - wordType: go around doing
    form: andar + gerund
    example: Anda buscando trabajo.
detection:
  - - base: seguir
      pos:
        - verb
    - pos:
        - verb
        - gerund
  - - base: ir
      pos:
        - verb
    - pos:
        - verb
        - gerund
  - - base: venir
      pos:
        - verb
    - pos:
        - verb
        - gerund
  - - base: llevar
      pos:
        - verb
    - pos:
        - verb
        - gerund
  - - base: andar
      pos:
        - verb
    - pos:
        - verb
        - gerund
related:
  - es:grammar:seguir-gerund
  - es:grammar:llevar-gerund
  - es:grammar:acabar-por
---

The gerund does not live only with **estar**. Each partner paints a different picture of the same action.

- **Estoy** aprendiendo. I'm learning. (now)
- **Sigo** aprendiendo. I'm still learning.
- **Voy** aprendiendo. I'm learning, bit by bit. (progress)
- **Llevo** un año aprendiendo. I've been learning for a year.
- **Ando** aprendiendo guitarra. These days I'm learning the guitar. (now and then)

**Ir** + gerund is a friend of **poco a poco** and **cada vez más**: **Poco a poco voy mejorando**. It is also a kind way to say "start without me": **Ve poniendo la mesa**, "You could start setting the table".

To say "still not", do not use the gerund but **sin** + infinitive: **Sigo sin entenderlo**, "I still don't understand it".

It is never **sigo a estudiar** or **sigo estudiar**.

All of these can go into any tense: **seguiré intentándolo; seguía lloviendo**.

---
key: es:grammar:estar-a-punto
level: A2
pattern: estoy a punto de salir
meaning: about to do something
themes:
  - verbs
  - time
formation:
  - wordType: now
    form: estar a punto de + infinitive
    example: Está a punto de llover.
  - wordType: in the past
    form: estaba a punto de + infinitive
    example: Estaba a punto de llamarte.
  - wordType: just finished
    form: acabar de + infinitive
    example: Acabo de llegar.
  - wordType: in the middle of it
    form: estar + gerund
    example: Estoy saliendo.
detection:
  - - base: estar
      pos:
        - verb
    - surface: a
    - surface: punto
    - surface: de
related:
  - es:grammar:acabar-de
  - es:grammar:ir-a-infinitive
  - es:grammar:estaba-gerund
---

**Estar a punto de** and an infinitive is "to be about to": it is going to happen at any moment.

- El programa está a punto de empezar. The program is about to start.
- Estoy a punto de terminar. I'm about to finish.

In the past, use the imperfect: **Estaba a punto de llamarte**, "I was just about to call you". It usually means that something else came first: **Estaba a punto de guardar el archivo cuando se fue la luz**.

Now you have the whole line of time around an action:

- **Voy a instalarlo**: I'm going to install it, some time.
- **Estoy a punto de instalarlo**: I'm about to install it.
- **Lo estoy instalando**: I'm installing it.
- **Acabo de instalarlo**: I've just installed it.

The pronoun goes at the end of the infinitive: **a punto de hacerlo**. It cannot go before **estar** here.

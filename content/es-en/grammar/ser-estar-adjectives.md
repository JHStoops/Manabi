---
key: es:grammar:ser-estar-adjectives
level: B1
pattern: es listo, está listo
meaning: adjectives that change with ser and estar
themes:
  - ser and estar
  - adjectives
formation:
  - wordType: listo
    form: 'ser: clever / estar: ready'
    example: Ya estoy lista.
  - wordType: aburrido
    form: 'ser: boring / estar: bored'
    example: Estoy aburrido.
  - wordType: bueno
    form: 'ser: good, kind / estar: tasty, in good health'
    example: La sopa está buena.
  - wordType: malo
    form: 'ser: bad, evil / estar: ill, gone bad'
    example: La leche está mala.
  - wordType: rico
    form: 'ser: rich / estar: delicious'
    example: ¡Qué rico está!
  - wordType: verde, vivo, orgulloso
    form: 'ser: green, lively, arrogant / estar: not ripe, alive, proud'
    example: Está vivo.
detection:
  - - base: estar
      pos:
        - verb
    - surface: listo
  - - base: estar
      pos:
        - verb
    - surface: lista
  - - base: estar
      pos:
        - verb
    - surface: aburrido
  - - base: estar
      pos:
        - verb
    - surface: rico
  - - base: estar
      pos:
        - verb
    - surface: rica
related:
  - es:grammar:ser-vs-estar
  - es:grammar:estar-participle-health
  - es:grammar:adjective-position-change
---

With most adjectives, **ser** describes what something is like, and **estar** how it is now. With some, the change is so big that English needs two different words.

- Lucía es muy lista. Lucía is very clever.
- Lucía ya está lista. Lucía is ready now.
- La película es aburrida. The movie is boring.
- Estoy aburrida. I'm bored.

The one people get wrong most often: **Soy aburrido** means "I'm a boring person"!

With food, **estar** gives your opinion of what you have in your mouth: **La sopa está rica**, "The soup is delicious". **El melón está verde** is about a melon that is not ripe yet, whatever its color.

**Orgulloso** changes from bad to good: **Es orgulloso**, "He's arrogant"; **Está orgulloso de su hija**, "He's proud of his daughter".

And with **muerto** and **vivo**, always **estar**: **Mis abuelos están vivos**.

---
key: es:grammar:tener-expressions
level: A1
pattern: tener hambre, tener frío
meaning: being hungry, cold, in a hurry
themes:
  - verbs
  - feelings
formation:
  - wordType: hungry
    form: tener hambre
    example: Tengo hambre.
  - wordType: cold, hot
    form: tener frío, tener calor
    example: ¿Tienes frío?
  - wordType: in a hurry
    form: tener prisa
    example: Tenemos prisa.
  - wordType: right
    form: tener razón
    example: Tienes razón.
  - wordType: very
    form: mucho, mucha + noun
    example: Tengo mucha hambre.
detection:
  - - base: tener
      pos:
        - verb
    - surface: hambre
  - - base: tener
      pos:
        - verb
    - surface: frío
  - - base: tener
      pos:
        - verb
    - surface: calor
  - - base: tener
      pos:
        - verb
    - surface: prisa
  - - base: tener
      pos:
        - verb
    - surface: razón
related:
  - es:grammar:tener-present
  - es:grammar:tener-age
  - es:grammar:weather-hace
---

English says "I am hungry". Spanish says "I have hunger": **Tengo hambre**. You already know this from ages: **Tengo veinte años**.

- Tengo frío. I am cold.
- ¿Tienes calor? Are you hot?
- No puedo hablar, tengo prisa. I can't talk, I'm in a hurry.
- Tienes razón. You are right.

**Hambre, frío, calor** and **prisa** are nouns, so "very" is **mucho** or **mucha**, not **muy**: **mucho frío, mucho calor, mucha hambre, mucha prisa**.

They do not change for a woman or a man: **Ana tiene frío**.

Compare three sentences with cold: **Tengo frío** (I feel cold), **Hace frío** (the weather is cold), **El agua está fría** (the water is cold).

Two more that you will hear: **tener sed**, "to be thirsty", and **tener sueño**, "to be sleepy".

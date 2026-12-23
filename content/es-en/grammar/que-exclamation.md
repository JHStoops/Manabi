---
key: es:grammar:que-exclamation
level: A1
pattern: ¡Qué bonito!
meaning: what a…, how…!
themes:
  - adjectives
  - feelings
formation:
  - wordType: adjective
    form: qué + adjective
    example: ¡Qué bonito!
  - wordType: noun
    form: qué + noun
    example: ¡Qué sorpresa!
  - wordType: noun and adjective
    form: qué + noun + tan (or más) + adjective
    example: ¡Qué lago tan grande!
  - wordType: with a verb
    form: qué + adjective or adverb + verb + person or thing
    example: ¡Qué alto es ese árbol!
detection:
  - - surface: qué
    - pos:
        - adjective
  - - surface: qué
    - pos:
        - noun
    - surface: tan
    - pos:
        - adjective
  - - surface: qué
    - pos:
        - noun
    - surface: más
    - pos:
        - adjective
---

To show surprise or say how much you like something, start with **qué**. It covers both English "how" and "what a".

- ¡Qué hermoso! How beautiful!
- ¡Qué suerte! What luck!
- ¡Qué paisaje tan bonito! What a pretty landscape!
- ¡Qué frío hace! How cold it is!
- ¡Qué bien cantas! How well you sing!

There is no word for "a" after **qué**. When you describe a noun, put **tan** or **más** before the adjective: **¡Qué casa tan grande!** and **¡Qué casa más grande!** mean the same.

If there is a verb, it comes before the person or thing: **¡Qué alto es ese árbol!**

**Qué** keeps its accent, and Spanish writes **¡** at the start.

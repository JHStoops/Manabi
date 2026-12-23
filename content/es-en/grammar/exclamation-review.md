---
key: es:grammar:exclamation-review
level: A2
pattern: ¡qué bien canta!, ¡cuánta gente!
meaning: exclamations about how and how much
themes:
  - style
  - adjectives
  - adverbs
formation:
  - wordType: + adjective
    form: ¡qué + adjective!
    example: ¡Qué bonito!
  - wordType: + adverb + verb
    form: ¡qué bien, qué mal…!
    example: ¡Qué bien canta!
  - wordType: + noun + más / tan
    form: ¡qué + noun + más / tan + adjective!
    example: ¡Qué voz tan bonita!
  - wordType: how much, how many
    form: ¡cuánto, cuánta, cuántos, cuántas!
    example: ¡Cuánta gente!
  - wordType: how much (verb)
    form: ¡cuánto + verb!
    example: ¡Cuánto te quiero!
  - wordType: how
    form: ¡cómo + verb!
    example: ¡Cómo llueve!
detection:
  - - surface: qué
    - pos:
        - adverb
    - pos:
        - verb
  - - surface: cuánta
    - pos:
        - noun
  - - surface: cuántos
    - pos:
        - noun
  - - surface: cuántas
    - pos:
        - noun
  - - surface: qué
    - pos:
        - adjective
related:
  - es:grammar:que-exclamation
  - es:grammar:cuanto-exclamation
  - es:grammar:muy-mucho
---

To show surprise, Spanish has three question words with an accent and two marks: **¡ … !**

**Qué** with an adjective, an adverb or a noun:

- ¡Qué bien toca! How well she plays!
- ¡Qué suerte! What luck!
- ¡Qué concierto tan largo! What a long concert!

"What a" is only **qué**, never **qué un**. If there is an adjective after the noun, put **tan** or **más** before it.

**Cuánto** agrees with the noun, or stays the same with a verb:

- ¡Cuántos músicos! So many musicians!
- ¡Cuánto has crecido! How you've grown!

**Cómo** with a verb, for the way or the amount: **¡Cómo baila!**, **¡Cómo llueve!**

The order is as in a question: the verb comes before the person: **¡Qué bien canta tu hermana!**

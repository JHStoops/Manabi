---
key: es:grammar:muy-mucho
level: A1
pattern: muy or mucho
meaning: very, a lot
themes:
  - adverbs
  - adjectives
formation:
  - wordType: before an adjective or adverb
    form: muy
    example: muy frío, muy bien
  - wordType: before a noun
    form: mucho, mucha, muchos, muchas
    example: mucho frío, muchas flores
  - wordType: after a verb
    form: mucho
    example: Llueve mucho.
detection:
  - - surface: muy
    - pos:
        - adjective
  - - surface: muy
    - pos:
        - adverb
  - - base: mucho
    - pos:
        - noun
  - - pos:
        - verb
    - surface: mucho
---

**Muy** means "very". It goes before an adjective or an adverb and never changes: **muy caliente**, **muy tarde**.

**Mucho** means "a lot, much, many". Before a noun it agrees: **mucho sol, mucha lluvia, muchos días, muchas flores**. After a verb it is always **mucho**: **Llueve mucho**.

- El agua está muy fría. The water is very cold.
- Hace mucho frío. It is very cold.
- Me gusta mucho el verano. I like summer a lot.

Watch the weather: English says "very cold", but in **hace frío** the word **frío** is a noun, so it is **mucho frío**. Do not say **muy mucho**: "very much" is just **mucho**.

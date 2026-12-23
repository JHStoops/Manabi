---
key: es:grammar:echar-de-menos
level: A2
pattern: echar de menos
meaning: missing people and places
themes:
  - feelings
  - verbs
formation:
  - wordType: Latin America
    form: extrañar + a + person
    example: Extraño a mi familia.
  - wordType: Spain
    form: echar de menos + a + person
    example: Echo de menos a mi familia.
  - wordType: a thing or place
    form: no a
    example: Extraño la comida de mi país.
  - wordType: something is missing
    form: faltar
    example: Falta un plato.
  - wordType: I need you, I miss you
    form: me haces falta
    example: Me haces falta.
  - wordType: miss a bus, a class
    form: perder
    example: Perdí el autobús.
detection:
  - - base: extrañar
      pos:
        - verb
  - - base: echar
      pos:
        - verb
    - surface: de
    - surface: menos
related:
  - es:grammar:personal-a
  - es:grammar:gustar-family
  - es:grammar:direct-object-lo
---

"To miss" has at least four translations.

**A person or place that is far away**: in Latin America, **extrañar**; in Spain, **echar de menos**. Both take **a** before a person.

- Extraño mucho a mis padres. I miss my parents a lot.
- Echamos de menos el mar. We miss the sea.
- ¿Me extrañas? Do you miss me?

The person who feels is the subject, as in English: **Te extraño**, "I miss you".

**A bus, a flight, a class**: **perder**. **Perdí el vuelo**, "I missed the flight".

**Something that is not there**: **faltar**. **Faltan dos sillas**, "Two chairs are missing".

**Me haces falta**, "I need you", works like **gustar**: here you are the subject.

**Extrañarse** and **me extraña** mean "to be surprised": **Me extraña su silencio**, "Her silence surprises me".

---
key: es:grammar:recomendar-que
level: B1
pattern: te recomiendo que descanses
meaning: recommending and advising
themes:
  - subjunctive
  - conditional
formation:
  - wordType: I recommend that you
    form: te recomiendo que + subjunctive
    example: Te recomiendo que duermas.
  - wordType: I advise, suggest
    form: te aconsejo que, te sugiero que
    example: Te sugiero que esperes.
  - wordType: the same, shorter
    form: te recomiendo + infinitive
    example: Te recomiendo esperar.
  - wordType: a thing
    form: te recomiendo + noun
    example: Te recomiendo este libro.
  - wordType: other advice you know
    form: deberías, yo que tú
    example: Deberías dormir.
detection:
  - - base: recomendar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: aconsejar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: sugerir
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:conditional-advice
  - es:grammar:pedir-que
  - es:grammar:es-importante-que
---

To recommend is to want something for another person, so the subjunctive comes again.

- Te recomiendo que descanses. I recommend that you rest.
- El médico me aconseja que coma menos sal. The doctor advises me to eat less salt.
- Te sugiero que hables con ella. I suggest that you talk to her.

The person has two places: the pronoun before the first verb, and the ending of the second: **te** recomiendo que habl**es**; **les** recomiendo que habl**en**.

With **recomendar** and **aconsejar** you may also use the infinitive: **Te recomiendo descansar**. With a longer sentence, **que** is clearer.

**Sugerir** changes like **sentir**: **sugiero, sugieres**.

How strong is it? From soft to strong: **Te sugiero que…, te aconsejo que…, deberías…, tienes que…**

To recommend a thing, no verb is needed: **¿Qué me recomienda?** "What do you recommend?"

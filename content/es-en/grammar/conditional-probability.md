---
key: es:grammar:conditional-probability
level: B2
pattern: serían las tres, habría salido
meaning: guessing about the past
themes:
  - conditional
  - past
  - time
formation:
  - wordType: probably is
    form: future
    example: Estará en casa.
  - wordType: probably was
    form: conditional
    example: Estaría en casa.
  - wordType: has probably gone
    form: future perfect
    example: Habrá salido.
  - wordType: had probably gone
    form: conditional perfect
    example: Habría salido.
  - wordType: I wonder
    form: question + same forms
    example: ¿Quién sería?
  - wordType: may well be… but
    form: future + pero
    example: Será rico, pero no lo parece.
detection:
  - - surface: serían
    - surface: las
  - - surface: sería
  - - surface: habría
    - pos:
        - verb
        - participle
  - - surface: habrá
    - pos:
        - verb
        - participle
related:
  - es:grammar:future-probability
  - es:grammar:future-perfect
  - es:grammar:conditional-perfect
  - es:grammar:deber-deber-de
---

In A2 you learned to guess with the future: **Serán las tres**, "It's probably three". Take one step back in time, and the future becomes the conditional:

- **Serían** las tres cuando llamaron. It was probably about three when they called.
- **Tendría** unos veinte años. She must have been about twenty.

The compound forms go one step further back:

- **Habrá firmado** ya. He has probably signed by now.
- No estaba; **habría salido** a comer. She wasn't there; she had probably gone out for lunch.

|                | now          | then          |
| -------------- | ------------ | ------------- |
| guess          | estará       | estaría       |
| guess, earlier | habrá estado | habría estado |

In a question it means "I wonder": **¿Quién sería?** "I wonder who it was."

There is also a polite way to disagree: **Será muy buen negociador, pero no me convence**, "He may be a very good negotiator, but he doesn't convince me".

The sense comes from the situation. **Estaría contento** can also be "he would be happy".

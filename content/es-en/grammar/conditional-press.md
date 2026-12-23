---
key: es:grammar:conditional-press
level: C1
pattern: habría dicho
meaning: news that is not confirmed
themes:
  - conditional
  - style
  - reported speech
formation:
  - wordType: is said to be
    form: conditional
    example: El ministro estaría enfermo.
  - wordType: is said to have done
    form: conditional perfect
    example: Habría aceptado dinero.
  - wordType: the source
    form: según fuentes…, al parecer
    example: según fuentes oficiales
  - wordType: allegedly
    form: presunto, supuesto + noun
    example: el presunto culpable
  - wordType: 'advice: avoid it in'
    form: some style guides reject it
    example: habría dicho
  - wordType: the standard version
    form: se cree que, parece que + indicative
    example: Se cree que aceptó.
detection:
  - - surface: habría
    - pos:
        - verb
        - participle
  - - surface: habrían
    - pos:
        - verb
        - participle
  - - surface: estaría
  - - surface: presunto
related:
  - es:grammar:conditional-probability
  - es:grammar:impersonal-se-review
  - es:grammar:hedging
---

Open a newspaper, above all in Latin America, and you will find conditionals with no **if**.

- El gobernador **habría recibido** dinero. The governor is said to have received money.
- El presidente **estaría** gravemente enfermo. The president is reportedly seriously ill.

The journalist is saying: **I was told this; I can't confirm it.** The simple conditional is for now, the compound for before.

Manuals of style, and the Academy too, advise against it. They prefer to name the source and use the indicative:

- **Según** fuentes del ministerio, **ha recibido** dinero.
- **Al parecer, está** enfermo.
- **Se cree que** hubo corrupción.

**Presunto** and **supuesto** protect the accused: **el presunto ladrón**, "the alleged thief". Both go before the noun.

Do not take it for "would": **El ministro habría dimitido** may mean "has reportedly resigned", or "would have resigned". Look for an **if** near by.

---
key: es:grammar:adverb-chains
level: C1
pattern: lenta y suavemente
meaning: adverbs in a row
themes:
  - adverbs
  - style
formation:
  - wordType: two in -mente
    form: adjective (fem.) + y + adverb in -mente
    example: lenta y suavemente
  - wordType: with other links
    form: tanto… como, pero, o
    example: clara pero brevemente
  - wordType: instead of -mente
    form: con + noun, de manera/modo/forma + adjective
    example: con elegancia
  - wordType: adjective as adverb
    form: hablar claro, trabajar duro, volar alto
    example: habla bajo
  - wordType: agreeing adjective
    form: verb + adjective of the subject
    example: Bailaban felices.
  - wordType: comment on it all
    form: sinceramente, afortunadamente, curiosamente + comma
    example: Afortunadamente, ganó.
  - wordType: accent
    form: the adjective's accent stays
    example: fácilmente
detection:
  - - surface: y
    - pos:
        - adverb
  - - surface: de
    - surface: manera
    - pos:
        - adjective
  - - surface: de
    - surface: forma
    - pos:
        - adjective
related:
  - es:grammar:adverbs-manner
  - es:grammar:de-modo-que
  - es:grammar:place-phrases-b2
---

**-Mente** was once a noun, "mind": **lenta mente**, "with a slow mind". That's why the adjective is feminine, why it keeps its accent, and why, in a chain, only the last one takes the ending:

- Danzaba **lenta y suavemente**. She danced slowly and gently.
- Respondió **clara pero brevemente**.

**Too many -mente** sound like a drum. Vary:

- **con** + noun: **con elegancia, con cuidado, con frecuencia**
- **de manera / de modo / de forma** + adjective: **de manera distinta**
- **sin** + noun: **sin prisa**

**A few adjectives serve as they are**: **hablar claro, jugar limpio, respirar hondo, pisar fuerte**.

**Or let the adjective agree with the person**: **Los niños escuchaban tranquilos**, "The children listened calmly". Literature loves this.

**At the head of the sentence, with a comma**, the adverb is your opinion: **Curiosamente, nadie aplaudió**, "Oddly enough, nobody applauded". Compare **Nadie aplaudió curiosamente**: not in an odd way!

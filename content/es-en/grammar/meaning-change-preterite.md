---
key: es:grammar:meaning-change-preterite
level: A2
pattern: supe, conocí, quise, pude
meaning: verbs that change their meaning in the past
themes:
  - past
  - verbs
formation:
  - wordType: saber
    form: 'sabía: knew'
    example: 'supe: found out'
  - wordType: conocer
    form: 'conocía: knew'
    example: 'conocí: met (the first time)'
  - wordType: querer
    form: 'quería: wanted'
    example: 'quise: tried; no quise: refused'
  - wordType: poder
    form: 'podía: could, was able to'
    example: 'pude: managed to; no pude: failed to'
  - wordType: tener
    form: 'tenía: had'
    example: 'tuve: had (at one moment), got'
detection:
  - - base: saber
      pos:
        - verb
        - preterite
  - - base: conocer
      pos:
        - verb
        - preterite
  - - surface: no
    - base: querer
      pos:
        - verb
        - preterite
  - - base: poder
      pos:
        - verb
        - preterite
related:
  - es:grammar:preterite-vs-imperfect
  - es:grammar:saber-conocer
  - es:grammar:preterite-irregular-u
---

With a few verbs, English often needs a different word for each of the two pasts. The reason is the usual one: the imperfect shows a state that was going on; the simple past shows the moment when it began or the result.

- Ya sabía la noticia. I already knew the news. / Supe la noticia ayer. I found out the news yesterday.
- Conocía bien a Marta. I knew Marta well. / Conocí a Marta en 2010. I met Marta in 2010.
- Podía entrar gratis. I could get in free. / Por fin pude entrar. I finally managed to get in.
- No quería ir. I didn't want to go. / No quise ir. I refused to go, and I didn't go.

**Quería ir** does not say whether I went. **No pude ir** says that I didn't.

These are the usual meanings, not a law. **No quise** may also be a simple "I didn't want to" about one occasion, and **Tuve un perro** is just "I had a dog (once)".

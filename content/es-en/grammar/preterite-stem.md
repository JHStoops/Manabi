---
key: es:grammar:preterite-stem
level: A2
pattern: pidió, durmió, se divirtió
meaning: past verbs that change e to i, o to u
themes:
  - past
  - verbs
formation:
  - wordType: e to i
    form: pedir, servir, repetir, preferir
    example: pidió, sirvieron, repitió, prefirieron
  - wordType: e to i, with se
    form: divertirse, sentirse, vestirse
    example: se divirtió, se sintieron
  - wordType: o to u
    form: dormir, morir
    example: durmió, murieron
  - wordType: no change
    form: yo, tú, nosotros
    example: pedí, pediste, pedimos
detection:
  - - base: pedir
      pos:
        - verb
        - preterite
  - - base: servir
      pos:
        - verb
        - preterite
  - - base: repetir
      pos:
        - verb
        - preterite
  - - base: preferir
      pos:
        - verb
        - preterite
  - - base: sentir
      pos:
        - verb
        - preterite
  - - base: divertir
      pos:
        - verb
        - preterite
  - - base: vestir
      pos:
        - verb
        - preterite
  - - base: conseguir
      pos:
        - verb
        - preterite
  - - base: seguir
      pos:
        - verb
        - preterite
  - - base: dormir
      pos:
        - verb
        - preterite
  - - base: morir
      pos:
        - verb
        - preterite
related:
  - es:grammar:stem-i
  - es:grammar:preterite-regular
---

Verbs in **-ir** that change a vowel in the present also change one in the past, but only a little: **e** becomes **i** and **o** becomes **u**. It happens only with **él, ella, usted** and **ellos, ellas, ustedes**.

- Ana pidió un cóctel. Ana ordered a cocktail.
- Los niños durmieron bien. The children slept well.
- Se divirtieron mucho. They had a lot of fun.
- Pedí una soda. I ordered a soda.

The endings are the regular ones: **pedí, pediste, pidió, pedimos, pidieron**.

Compare the two tenses: **duerme** is "she sleeps", **durmió** is "she slept"; **prefiere**, **prefirió**.

Only **-ir** verbs do this. Verbs in **-ar** and **-er** do not: **cerró, volvió, perdieron**. **Reír** and **sonreír** lose a letter too: **rio, sonrieron**.

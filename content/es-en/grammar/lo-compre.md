---
key: es:grammar:lo-compre
level: A2
pattern: lo compré, las comí
meaning: pronouns with the past
themes:
  - past
  - pronouns
formation:
  - wordType: it, him (el pan)
    form: lo + past
    example: Lo compré.
  - wordType: it, her (la piña)
    form: la + past
    example: La probamos.
  - wordType: them (los limones)
    form: los + past
    example: Los vi.
  - wordType: them (las uvas)
    form: las + past
    example: Las lavó.
  - wordType: not
    form: no + pronoun + past
    example: No lo compré.
  - wordType: me, you, us
    form: me, te, nos + past
    example: Nos llamaron.
detection:
  - - surface: lo
    - pos:
        - verb
        - preterite
  - - surface: la
    - pos:
        - verb
        - preterite
  - - surface: los
    - pos:
        - verb
        - preterite
  - - surface: las
    - pos:
        - verb
        - preterite
related:
  - es:grammar:direct-object-lo
  - es:grammar:dar-ver-past
---

The small words **lo, la, los, las** go in the same place in the past as in the present: right before the verb. English puts "it" and "them" after it.

- ¿El pan? Lo compré ayer. The bread? I bought it yesterday.
- Perdí las llaves y no las encontré. I lost the keys and did not find them.
- Vi a Elena, pero ella no me vio. I saw Elena, but she did not see me.

**No** comes before the small word: **No los vi**.

Choose the word by the noun it stands for: **el maíz** is **lo**, **la lechuga** is **la**, **las uvas** is **las**. The person who does the action does not matter: **Ana lo compró** and **Luis lo compró**.

Look for the accent: **lo compro** is "I buy it", **lo compró** is "she bought it".

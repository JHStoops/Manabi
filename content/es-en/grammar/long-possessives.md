---
key: es:grammar:long-possessives
level: A1
pattern: el mío, un amigo mío
meaning: mine, yours, of mine
themes:
  - pronouns
  - adjectives
formation:
  - wordType: mine
    form: mío, mía, míos, mías
    example: Es mío.
  - wordType: yours (tú)
    form: tuyo, tuya, tuyos, tuyas
    example: ¿Es tuyo?
  - wordType: yours (usted, ustedes), his, hers, theirs
    form: suyo, suya, suyos, suyas
    example: Es suyo.
  - wordType: ours
    form: nuestro, nuestra, nuestros, nuestras
    example: Son nuestros.
  - wordType: of mine
    form: noun + mío
    example: un amigo mío
  - wordType: in place of a noun
    form: el, la, los, las + mío
    example: mi casa y la tuya
detection:
  - - base: mío
  - - base: tuyo
  - - base: suyo
  - - surface: el
    - surface: nuestro
  - - surface: la
    - surface: nuestra
related:
  - es:grammar:possessives
---

**Mi** and **tu** go before a noun. When the noun is not right after, use the long forms: **mío, tuyo, suyo, nuestro**. They agree with the thing, not with the owner.

- Esta maleta es mía. This suitcase is mine.
- ¿Son tuyos estos lentes? Are these glasses yours?
- Es un amigo mío. He is a friend of mine.

To avoid repeating a noun, put **el**, **la**, **los** or **las** in front: **Mi casa es pequeña y la tuya es grande**, "My house is small and yours is big".

**Suyo** can be his, hers, theirs or yours (**usted** or **ustedes**). If it is not clear, say **de él**, **de ella**, **de usted** and so on.

In Spain, for a group of friends, "yours" is **vuestro**, and "your" is **vuestro** too: **vuestra casa**.

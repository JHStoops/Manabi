---
key: es:grammar:me-duele
level: A1
pattern: me duele, me duelen
meaning: saying what hurts
themes:
  - verbs
  - feelings
formation:
  - wordType: one part
    form: me, te, le duele + el, la
    example: Me duele la cabeza.
  - wordType: more parts
    form: me, te, le duelen + los, las
    example: Le duelen los pies.
  - wordType: noun
    form: tener dolor de + part
    example: Tengo dolor de cabeza.
detection:
  - - base: doler
  - - base: tener
      pos:
        - verb
    - surface: dolor
---

**Doler** works like **gustar**: the part that hurts decides the verb. **Me duele la cabeza** is, word for word, "the head hurts to me". Use **duele** for one part and **duelen** for more than one.

Spanish says **la cabeza**, not **mi cabeza**: **me** already says whose it is.

- Me duele la espalda. My back hurts.
- ¿Te duelen los ojos? Do your eyes hurt?
- A mi hijo le duele un dedo. My son's finger hurts.

You can also use the noun, with **tener** and no article: **Tengo dolor de cabeza**, "I have a headache".

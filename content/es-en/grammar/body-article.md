---
key: es:grammar:body-article
level: A1
pattern: Tiene los ojos azules.
meaning: the body, with el and la
themes:
  - articles
  - nouns
formation:
  - wordType: describing
    form: tener + el, la + part + adjective
    example: Tiene los ojos azules.
  - wordType: moving
    form: verb + el, la + part
    example: Abro la boca.
  - wordType: to yourself
    form: me, te, se + verb + el, la + part
    example: Me toco la cara.
  - wordType: odd one
    form: la mano, las manos
    example: Tengo las manos frías.
detection:
  - - base: tener
      pos:
        - verb
    - surface: los
    - surface: ojos
  - - base: tener
      pos:
        - verb
    - surface: el
    - surface: pelo
  - - base: tener
      pos:
        - verb
    - surface: las
    - surface: manos
  - - base: tener
      pos:
        - verb
    - surface: la
    - surface: cara
---

With parts of the body, Spanish says **el, la, los, las** where English says "my", "your" or "his": **Abro la boca**, "I open my mouth". It is clear whose mouth it is.

To describe someone, use **tener**, the article, the part and an adjective that agrees with it. English has no article here.

- Ana tiene los ojos verdes. Ana has green eyes.
- Mi hijo tiene el pelo largo. My son has long hair.
- Tengo las manos frías. My hands are cold.
- Los niños levantan la mano. The children raise their hands.

In the last example each child raises one hand, so **la mano** is singular.

**Mano** ends in **-o** but is feminine: **la mano derecha**, "the right hand".

When you do something to your own body, **me, te, se** shows whose it is: **Me toco la cabeza**, "I touch my head".

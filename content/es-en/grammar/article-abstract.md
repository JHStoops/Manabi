---
key: es:grammar:article-abstract
level: B2
pattern: la vida, el español, en Perú
meaning: articles with abstract nouns, languages and places
themes:
  - articles
  - nouns
  - place
formation:
  - wordType: in general
    form: el, la, los, las + noun
    example: La vida es breve.
  - wordType: some, any
    form: no article
    example: Tengo paciencia.
  - wordType: languages
    form: el + language; not after hablar, en, de
    example: El inglés es fácil. Hablo inglés.
  - wordType: countries
    form: none, mostly; la India, El Salvador; (el) Perú
    example: Vivo en Perú.
  - wordType: with a description
    form: el, la + place + adjective, de
    example: la España de hoy
  - wordType: titles, days, parts of the body
    form: el señor Ruiz, el lunes, las manos
    example: el doctor Díaz
detection:
  - - surface: la
    - surface: vida
  - - pos:
        - article
    - pos:
        - noun
    - pos:
        - verb
  - - surface: el
    - surface: español
  - - surface: la
    - surface: gente
related:
  - es:grammar:articles-geography
---

English drops "the" from ideas; Spanish puts it in.

**Ideas and whole classes: article.**

- **La globalización** nos afecta a todos. Globalization affects us all.
- Me interesan **los dialectos**. I'm interested in dialects.

**An amount of it, some of it: none.**

- Hace falta **paciencia**. You need patience.
- Aquí se hablan **dialectos**. Dialects are spoken here.

Compare: **Me gusta el café** (coffee in general). **Bebo café** (some).

**Languages** take **el**, but not after **hablar, en** and **de**, and seldom after **saber, aprender, estudiar**: **El guaraní** es oficial. Hablo **quechua**.

**Countries** go bare: **Escocia, Haití**. In a few, the article is part of the name, or optional: **El Salvador, la India, (el) Perú, (los) Estados Unidos**. As soon as you describe the place, the article comes: **la Europa del norte, el México de los años veinte**.

**Next year, last week** need it too: **el próximo año, la semana pasada**.

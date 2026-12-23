---
key: es:grammar:article-surname
level: C2
pattern: los Buendía, la Mistral
meaning: articles with names
themes:
  - articles
  - nouns
  - style
formation:
  - wordType: a family
    form: los + surname (singular)
    example: los Buendía
  - wordType: 'a dynasty: plural'
    form: los Borbones, los Austrias
    example: los Borbones
  - wordType: a woman artist, by surname
    form: la + surname
    example: la Mistral
  - wordType: a certain; a new; a work by
    form: un + name
    example: un tal García; un Picasso
  - wordType: the… side of him
    form: el + name + adjective, que
    example: el Neruda joven
  - wordType: in speech, in some countries
    form: el, la + first name
    example: la María
  - wordType: 'titles: yes about, no to'
    form: el señor, la doctora; not don, fray, san
    example: la señora Ruiz
detection:
  - - surface: un
    - surface: tal
  - - surface: los
    - pos:
        - noun
related:
  - es:grammar:article-c1
  - es:grammar:articles-geography
  - es:grammar:nationality-article
---

A name needs no article. When it has one, there is a reason.

**Families**: **los Buendía**, **los García**: the surname stays in the singular. Only royal houses take the plural: **los Borbones, los Austrias**.

**Un tal**: **Preguntó por ti un tal Ramírez**, "Somebody called Ramírez asked for you". **Un Picasso**: a painting. **No es un Borges**: no great writer.

**Part of a life**: **el Neruda de los últimos años**, "the Neruda of the last years"; **la Lima colonial**.

**Women artists**: **la Mistral, la Pardo Bazán, la Callas**: old-fashioned today, and often thought unfair, since nobody says _el Neruda_. Write **Mistral**.

**La María, el Juan**: normal speech in Chile, in Catalonia and in the countryside; elsewhere it sounds rustic.

**Titles**: **La doctora Ruiz no está**, but **Buenos días, doctora Ruiz**. **Don, doña, san, fray** never take one: **don Quijote**.

**Nicknames** always do: **Alfonso X el Sabio, Juana la Loca, el Greco**.

---
key: es:grammar:el-tonto-de
level: B2
pattern: el tonto de mi hermano
meaning: that fool of a brother
themes:
  - adjectives
  - nouns
  - style
  - feelings
formation:
  - wordType: my silly brother
    form: el + adjective + de + person
    example: el tonto de mi hermano
  - wordType: a hell of a house
    form: un + noun + de + noun
    example: una maravilla de casa
  - wordType: those poor
    form: pobre de mí; los pobres de mis padres
    example: ¡Pobre de mí!
  - wordType: agrees with the person
    form: la, los, las
    example: la tonta de tu prima
  - wordType: so (much of a)
    form: qué + noun + tan / más + adjective
    example: ¡Qué tipo tan pesado!
  - wordType: he is such a
    form: es de un + adjective + que
    example: Es de un pesado que…
detection:
  - - surface: el
    - pos:
        - adjective
    - surface: de
  - - surface: la
    - pos:
        - adjective
    - surface: de
  - - surface: pobre
    - surface: de
related:
  - es:grammar:gran-grande
  - es:grammar:lo-neuter
  - es:grammar:article-instead-possessive
---

Here is a small pattern with a lot of temperament. Take an adjective, put the article in front, and link it with **de** to the victim:

- **El caprichoso de mi jefe** ha cambiado otra vez de idea. That moody boss of mine has changed his mind again.
- **La pesada de tu prima** no deja de llamar. That annoying cousin of yours won't stop calling.

The article and the adjective agree with the person: **los tontos de mis hermanos**.

It is nearly always a complaint, though it can be a loving one. In front of the person himself it may hurt.

**Pobre** joins in with pity: **La pobre de Ana lo pasó muy mal**, "Poor Ana had a bad time". And of oneself: **¡Pobre de mí!**

Things can be praised with nouns: **una maravilla de casa**, "a wonder of a house"; **un desastre de cocina**.

Another strong one: **Es de un maniático que asusta**, "He's so fussy that it's frightening".

---
key: es:grammar:le-for-things
level: B2
pattern: échale sal, se le añade agua
meaning: le for things
themes:
  - pronouns
  - verbs
formation:
  - wordType: add to it
    form: echar(le), añadir(le), poner(le) + thing
    example: Échale sal.
  - wordType: recipes, for anybody
    form: se le + verb + thing
    example: Se le añade agua.
  - wordType: take away from it
    form: quitar(le), sacar(le)
    example: Quítale la piel.
  - wordType: parts of things
    form: le + verb + article + part
    example: Le cambié la rueda.
  - wordType: to several
    form: les
    example: Échales sal.
  - wordType: 'Mexico: go on!'
    form: ándale, córrele, pásale
    example: ¡Pásale!
detection:
  - - surface: se
    - surface: le
    - pos:
        - verb
  - - surface: échale
  - - surface: le
    - base: echar
  - - surface: le
    - base: añadir
  - - surface: le
    - base: quitar
related:
  - es:grammar:indirect-object-le
  - es:grammar:passive-se
  - es:grammar:article-instead-possessive
  - es:grammar:infinitive-instructions
---

**Le** is for "to him, to her". It is also for "to it", when something is given to a thing, put on it, or taken from it.

- La sopa está sosa; **échale** sal. The soup has no taste; add salt to it.
- **Quítale** la piel al pollo. Take the skin off the chicken.
- **Le** cambié la rueda a la bici. I changed the bike's wheel.

English says "its wheel". Spanish says "to it, **the** wheel", just as with parts of the body.

**Lo** and **le** do different jobs: **échalo** is "pour it in"; **échale** is "add something **to it**".

In recipes for anybody, put **se** first: **Se le añade agua**. With plural things the verb agrees: **Se le añaden dos huevos**.

If you use both pronouns with a command: **échasela**, "add it to it".

In Mexico **le** also joins commands with no meaning of its own: **¡Ándale! ¡Pásale!** "Come on! Come in!"

---
key: es:grammar:sirve-para-parece
level: A2
pattern: parece de oro, es como
meaning: it looks like, it is like
themes:
  - comparison
  - verbs
  - adjectives
formation:
  - wordType: looks + adjective
    form: parece + adjective
    example: Parece antiguo.
  - wordType: looks like a…
    form: parece + un, una + noun
    example: Parece un barco.
  - wordType: looks as if made of
    form: parece de + material
    example: Parece de oro.
  - wordType: is like
    form: es como + un, una + noun
    example: Es como una casa pequeña.
  - wordType: is used for
    form: sirve para + infinitive
    example: Sirve para abrir botellas.
  - wordType: a kind of
    form: es una especie de, un tipo de
    example: Es una especie de máscara.
detection:
  - - base: parecer
      pos:
        - verb
    - surface: un
  - - base: parecer
      pos:
        - verb
    - surface: una
  - - base: parecer
      pos:
        - verb
    - surface: de
  - - base: servir
      pos:
        - verb
    - surface: para
related:
  - es:grammar:parecerse-a
  - es:grammar:para-que-sirve
  - es:grammar:ser-de-material
  - es:grammar:comparison-mas-que
---

When you do not know the word for something, describe it. Four tools are enough.

- **Es una especie de…** It's a kind of… **Es una especie de sombrero**.
- **Es como…** It's like… **Es como un lápiz, pero más grueso**.
- **Parece…** It looks (like)… **Parece de oro**, "It looks like gold".
- **Sirve para…** It's for… **Sirve para cortar papel**.

With **parece**, English "like" is not translated: "It looks like a mask" is **Parece una máscara**, never **parece como**.

For what a thing is made of, use **de**: **es de madera**, "it's wooden"; **parece de cristal**, "it looks like glass".

You can also give its form and size: **Es redondo, grande y de metal**.

Remember **parecerse a**: **Este cuadro se parece a aquel**, "This painting is similar to that one". There you compare two things that both exist.

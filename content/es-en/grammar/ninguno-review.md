---
key: es:grammar:ninguno-review
level: A2
pattern: no me gustó ninguno
meaning: none of them
themes:
  - negation
  - pronouns
formation:
  - wordType: before a masculine noun
    form: ningún
    example: ningún cuadro
  - wordType: before a feminine noun
    form: ninguna
    example: ninguna obra
  - wordType: alone
    form: ninguno, ninguna
    example: No compré ninguno.
  - wordType: none of
    form: ninguno de, ninguna de + plural
    example: ninguna de las obras
  - wordType: some
    form: algún, alguna, algunos, algunas
    example: algunas fotos
  - wordType: neither, nor
    form: ni… ni…
    example: ni este ni aquel
detection:
  - - surface: ningún
    - pos:
        - noun
  - - surface: ninguna
    - pos:
        - noun
  - - surface: ninguno
  - - surface: ninguna
    - surface: de
related:
  - es:grammar:alguno-ninguno
  - es:grammar:no-double-negative
  - es:grammar:ni-ni
  - es:grammar:indefinite-cualquier
---

**Ninguno** is "not one". It shortens to **ningún** before a masculine noun, like **un** and **algún**.

- No conozco ningún museo aquí. I don't know any museum here.
- No me gustó ninguna obra. I didn't like any of the works.
- Ninguno de los cuadros es auténtico. None of the paintings is authentic.

If it comes after the verb, the verb needs **no**. If it comes first, there is no **no**: **Ninguno me gustó**.

It is nearly always singular, even where English has a plural: "I don't have any photos" is **No tengo ninguna foto**.

With **de**, use the full form and a singular verb: **Ninguna de las obras es suya**.

For two, English says "neither": **No me gusta ninguno de los dos**, "I don't like either of them".

Compare **nadie** (no person, no **de**) and **nada** (no thing). "None of my friends" is **ninguno de mis amigos**, not **nadie de mis amigos**.

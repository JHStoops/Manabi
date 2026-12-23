---
key: es:grammar:se-necesita
level: A1
pattern: se vende, se necesita
meaning: for sale, wanted
themes:
  - verbs
  - pronouns
formation:
  - wordType: one thing
    form: se vende, se alquila + noun
    example: Se vende casa.
  - wordType: more than one
    form: se venden, se alquilan + noun
    example: Se venden libros.
  - wordType: looking for one person
    form: se busca, se necesita + job
    example: Se busca cocinero.
  - wordType: looking for several
    form: se buscan, se necesitan + jobs
    example: Se buscan cocineros.
detection:
  - - surface: se
    - base: vender
      pos:
        - verb
        - present
  - - surface: se
    - base: necesitar
      pos:
        - verb
        - present
  - - surface: se
    - base: alquilar
      pos:
        - verb
        - present
  - - surface: se
    - base: buscar
      pos:
        - verb
        - present
related:
  - es:grammar:se-impersonal
  - es:grammar:jobs-no-article
---

On signs and in ads, Spanish uses **se** and a verb. It does not say who sells or who needs something.

- Se vende casa. House for sale.
- Se alquilan bicicletas. Bikes for rent.
- Se necesita mesera. Waitress wanted.
- Se buscan trabajadores para la fábrica. Factory workers wanted.

It is the **se** of **se habla español**. The verb agrees with the thing: one house, **se vende**; several houses, **se venden**.

An ad often leaves out **un** and **una**: **Se vende carro**. In a normal sentence, you put them back: **En mi calle se vende una casa muy bonita**.

English changes the words, not the verb: "for sale", "for rent", "wanted". Do not translate them one by one. Learn these four: **se vende, se alquila, se busca, se necesita**.

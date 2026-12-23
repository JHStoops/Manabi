---
key: es:grammar:gustar-family
level: A1
pattern: me interesa, me encanta, me parece
meaning: verbs that work like gustar
themes:
  - verbs
  - feelings
formation:
  - wordType: one thing, or a verb
    form: me, te, le, nos, les + interesa, encanta
    example: Me interesa el tema.
  - wordType: more than one thing
    form: me, te, le, nos, les + interesan, encantan
    example: Me encantan sus libros.
  - wordType: opinion
    form: me, te, le, nos, les + parece, parecen + adjective
    example: Me parece fácil.
  - wordType: who
    form: a + person + le, les
    example: A Ana le interesa el arte.
detection:
  - - pos:
        - pronoun
    - base: interesar
      pos:
        - verb
        - present
        - 3s
  - - pos:
        - pronoun
    - base: interesar
      pos:
        - verb
        - present
        - 3p
  - - pos:
        - pronoun
    - base: encantar
      pos:
        - verb
        - present
        - 3s
  - - pos:
        - pronoun
    - base: encantar
      pos:
        - verb
        - present
        - 3p
  - - pos:
        - pronoun
    - base: parecer
      pos:
        - verb
        - present
        - 3s
  - - pos:
        - pronoun
    - base: parecer
      pos:
        - verb
        - present
        - 3p
related:
  - es:grammar:gustar
  - es:grammar:a-mi-me-gusta
---

Some verbs work like **gustar**. The thing is the subject, and **me, te, le, nos, les** show who has the feeling.

- Me interesa la historia. I am interested in history.
- Nos encantan sus novelas. We love her novels.
- Este capítulo me parece difícil. This chapter seems difficult to me.

The verb looks at the thing: **me encanta el libro**, but **me encantan los libros**. Before another verb, use one: **Me encanta leer**.

**Me encanta** is already strong. Do not add **mucho**. **Me interesa mucho** is fine.

After **me parece** put an adjective, or **bien** or **mal** (or **que** and a sentence, as you know). The adjective agrees with the thing: **La idea me parece buena**. To ask for an opinion, say **¿Qué te parece?**, "What do you think?"

To name the person, begin with **a**: **A Luis le interesa la literatura**.

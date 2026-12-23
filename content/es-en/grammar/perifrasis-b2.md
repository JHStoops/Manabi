---
key: es:grammar:perifrasis-b2
level: B2
pattern: ponerse a, romper a, echar a
meaning: verbs for starting suddenly
themes:
  - verbs
  - past
  - style
formation:
  - wordType: start
    form: empezar a, comenzar a, ponerse a + infinitive
    example: Se puso a gritar.
  - wordType: start moving
    form: echar(se) a + correr, andar, volar, llorar, reír
    example: Echó a correr.
  - wordType: burst out
    form: romper a + llorar, llover, aplaudir
    example: Rompió a llorar.
  - wordType: feel like suddenly
    form: dar por + infinitive
    example: Le dio por cantar.
  - wordType: end up
    form: acabar, terminar + gerund; acabar por + infinitive
    example: Acabó confesando.
  - wordType: manage; come to
    form: llegar a, alcanzar a + infinitive
    example: No llegó a verlo.
  - wordType: stop
    form: dejar de, parar de + infinitive
    example: Paró de llover.
detection:
  - - base: echar
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: romper
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: poner
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: llegar
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: acabar
      pos:
        - verb
    - pos:
        - verb
        - gerund
related:
  - es:grammar:periphrasis-empezar-a
  - es:grammar:acabar-de
  - es:grammar:deber-deber-de
  - es:grammar:dejar-participle
---

There are many ways to begin. The verb that you choose adds the speed and the mood.

- **empezar a**: neutral
- **ponerse a**: sets about it. **Se puso a buscar** a los heridos.
- **echar a**: with movement, all at once. **El ladrón echó a correr**. The thief started to run.
- **romper a**: like a dam that breaks. **El público rompió a aplaudir**. The audience burst into applause.
- **darle a uno por**: a sudden fancy. **Le dio por aprender ruso**. He took it into his head to learn Russian.

Each has its fixed company: **echar a** goes with **correr, andar, volar, nadar, reír, llorar**; **romper a** with **llorar, reír, llover, hablar, aplaudir**.

And how things end:

- **Acabó confesando. / Acabó por confesar.** He ended up confessing.
- **No llegué a verlo.** I didn't get to see it.
- **Llegó a ser** jueza. She got to be a judge.
- **Dejaron de** disparar. They stopped shooting.

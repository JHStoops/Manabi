---
key: es:grammar:pedir-que
level: B1
pattern: te pido que me ayudes
meaning: asking someone to do something
themes:
  - subjunctive
  - connecting
  - verbs
formation:
  - wordType: ask someone to
    form: pedir + a person + que + subjunctive
    example: Te pido que vengas.
  - wordType: tell someone to
    form: decir + a person + que + subjunctive
    example: Dile que venga.
  - wordType: beg, order
    form: rogar, mandar, ordenar que
    example: Te ruego que me creas.
  - wordType: insist that
    form: insistir en que + subjunctive
    example: Insiste en que coma.
  - wordType: 'not a request: a fact'
    form: decir que + indicative
    example: Dice que viene.
detection:
  - - base: pedir
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: dile
    - surface: que
  - - surface: insiste
    - surface: en
    - surface: que
related:
  - es:grammar:querer-que
  - es:grammar:double-object-se
  - es:grammar:reported-present
---

To ask somebody to do something, Spanish uses two parts: the person with **me, te, le**, and then **que** with the subjunctive.

- Te pido que me ayudes. I'm asking you to help me.
- Mis padres me piden que los llame. My parents ask me to call them.
- Dile que venga. Tell him to come.

English says "ask **her to come**". Do not translate the "to": **Le pido que venga**.

**Decir** has two lives. With the indicative, it gives information; with the subjunctive, it gives an order:

- Dice que **viene**. She says she's coming.
- Dice que **vengas**. She says you should come.

**Pedir** is to ask **for** something or ask someone to do it. To ask a question is **preguntar**: **Le pregunto si viene**.

**Insistir en que** and **rogar que** make it stronger: **Te ruego que me perdones**, "I beg you to forgive me".

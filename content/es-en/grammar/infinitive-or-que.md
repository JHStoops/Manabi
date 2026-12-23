---
key: es:grammar:infinitive-or-que
level: B1
pattern: quiero ir, quiero que vayas
meaning: 'one person or two: infinitive or que'
themes:
  - subjunctive
  - verbs
  - connecting
formation:
  - wordType: the same person
    form: verb + infinitive
    example: Quiero ir.
  - wordType: another person
    form: verb + que + subjunctive
    example: Quiero que vayas.
  - wordType: with feelings
    form: me alegra verte / me alegra que vengas
    example: Me alegra verte.
  - wordType: with prepositions
    form: para salir / para que salgas
    example: para salir
  - wordType: verbs with me, te, le
    form: te dejo salir, te mando callar
    example: Te dejo salir.
detection:
  - - base: querer
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: querer
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: esperar
      pos:
        - verb
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:querer-que
  - es:grammar:infinitive-after-verb
  - es:grammar:esperar-que
  - es:grammar:subjunctive-emotion
---

You now have many verbs that take **que** and the subjunctive. Before you use it, ask one question: **who does the second verb?**

**The same person: infinitive**

- Quiero adoptar un perro. I want to adopt a dog.
- Espero ser buena madre. I hope to be a good mother.
- Siento llegar tarde. I'm sorry I'm late.

**A different person: que + subjunctive**

- Quiero que adoptemos un perro. I want us to adopt a dog.
- Espero que seas feliz. I hope you're happy.
- Siento que llegues tarde. I'm sorry you're late.

"We" counts as different from "I": **Quiero que vayamos juntos**.

**Quiero que yo vaya** is wrong: say **Quiero ir**.

Verbs that tell facts are different: with **creer, saber, decir**, one person can use **que** too: **Creo que voy a ir**.

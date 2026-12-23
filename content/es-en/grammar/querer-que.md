---
key: es:grammar:querer-que
level: B1
pattern: quiero que vengas
meaning: wanting someone else to do something
themes:
  - subjunctive
  - verbs
  - connecting
formation:
  - wordType: 'one person: infinitive'
    form: querer + infinitive
    example: Quiero bailar.
  - wordType: 'two people: que'
    form: querer que + subjunctive
    example: Quiero que bailes.
  - wordType: also with
    form: preferir que, necesitar que
    example: Prefiero que esperes.
  - wordType: asking what someone wants
    form: ¿Quieres que…?
    example: ¿Quieres que abra?
detection:
  - - base: querer
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: preferir
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: necesitar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:present-subjunctive
  - es:grammar:querer-infinitive
  - es:grammar:infinitive-or-que
---

English says "I want **you to dance**". Spanish cannot. It says "I want **that you dance**", and "dance" goes into the subjunctive.

- Quiero bailar. I want to dance.
- Quiero que bailes. I want you to dance.

Count the people. If the one who wants is the one who does it, use the infinitive. If they are two different people, use **que** and the subjunctive.

You never say **Te quiero bailar** or **Quiero tú bailar**.

**Preferir que** and **necesitar que** work in the same way:

- Prefiero que me llames mañana. I'd rather you called me tomorrow.
- Necesito que me ayudes. I need you to help me.

**¿Quieres que…?** is a friendly way to offer something: **¿Quieres que te ayude?** "Do you want me to help you?", "Shall I help you?"

Pronouns go before the subjunctive: **que me llames**.

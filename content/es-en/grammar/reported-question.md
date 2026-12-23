---
key: es:grammar:reported-question
level: B1
pattern: me preguntó si, me preguntó dónde
meaning: reporting a question
themes:
  - reported speech
  - questions
formation:
  - wordType: yes-or-no question
    form: preguntar si + verb
    example: Me preguntó si venía.
  - wordType: question word
    form: preguntar dónde, qué, cuándo…
    example: Me preguntó dónde vivía.
  - wordType: often in speech
    form: preguntar que si, que dónde
    example: Me preguntó que si venía.
  - wordType: same steps back
    form: present → imperfect, future → conditional
    example: si vendría
  - wordType: not only with preguntar
    form: no sé si, quiero saber cuándo
    example: No sé si viene.
  - wordType: whether or not
    form: si… o no
    example: No sé si viene o no.
detection:
  - - base: preguntar
      pos:
        - verb
    - surface: si
    - pos:
        - verb
  - - base: preguntar
      pos:
        - verb
    - surface: dónde
  - - base: preguntar
      pos:
        - verb
    - surface: qué
  - - base: saber
      pos:
        - verb
    - surface: si
related:
  - es:grammar:reported-past
  - es:grammar:question-words
  - es:grammar:reported-command
---

To report a question, keep the question word. If there is none, use **si**, "if, whether".

- “¿Tienes hambre?” → Me preguntó si tenía hambre. He asked me if I was hungry.
- “¿Dónde vives?” → Me preguntó dónde vivía. He asked me where I lived.

The tenses step back as with **dijo que**. The question marks go, but the accent stays: **dónde, qué, cuándo**.

In speech you will hear a **que** in the middle: **Me preguntó que si venía, que dónde vivía**. It is correct, and it sounds lively.

Unlike English, there is no change of order to worry about: verb and subject stay as they were, **Me preguntó dónde estaba la comisaría**.

The same happens with **no sé, quiero saber, dime**: **No sé si viene**; **Dime cuándo sales**.

This **si** can go with the conditional: **No sabía si vendría**. It is not the **si** of a condition.

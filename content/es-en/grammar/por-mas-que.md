---
key: es:grammar:por-mas-que
level: B2
pattern: por más que lo intento
meaning: however much
themes:
  - connecting
  - subjunctive
  - comparison
formation:
  - wordType: however much, a fact
    form: por más que, por mucho que + indicative
    example: por más que lo intento
  - wordType: however much, future or not sure
    form: por más que + subjunctive
    example: por más que lo intentes
  - wordType: with a noun
    form: por más, por muchos, por muchas + noun + que
    example: por muchas horas que duerma
  - wordType: with an adjective, adverb
    form: por (muy) + adjective + que + subjunctive
    example: por muy cansado que esté
  - wordType: even if
    form: aunque, incluso si
    example: aunque insistas
detection:
  - - surface: por
    - surface: más
    - surface: que
  - - surface: por
    - surface: mucho
    - surface: que
  - - surface: por
    - surface: muy
    - pos:
        - adjective
    - surface: que
related:
  - es:grammar:aunque-indicative-subjunctive
  - es:grammar:cuanto-mas-mas
  - es:grammar:aunque-moods
  - es:grammar:sea-lo-que-sea
---

You try and try, and the result stays the same. That is **por más que**.

- **Por más que** entreno, no adelgazo. However much I train, I don't lose weight.
- **Por mucho que** insistas, no iré. However much you insist, I won't go.

Which mood? The logic of **aunque**:

- it **is** so, I am telling you: indicative (**por más que entreno**);
- it **may** be so, now or in the future: subjunctive (**por más que entrenes**).

With a **noun**, "much" agrees: **por muchas pastillas que tome**, "however many pills she takes".

With an **adjective**, use **por muy… que**, nearly always with the subjunctive: **Por muy sano que sea, no me gusta**, "However healthy it is, I don't like it".

Do not say **por mucho cansado**. Before adjectives and adverbs it is **muy**: **por muy tarde que llegue**.

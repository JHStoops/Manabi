---
key: es:grammar:word-order-verse
level: C1
pattern: subject after the verb
meaning: when the subject comes last
themes:
  - style
  - verbs
  - nouns
formation:
  - wordType: verb + subject
    form: news, arrivals, existence
    example: Llegó la primavera.
  - wordType: gustar and family
    form: thing last
    example: Me gusta la capilla.
  - wordType: after a place, a time
    form: place + verb + subject
    example: En la torre vive un búho.
  - wordType: after que, donde, cuando
    form: verb + subject
    example: la casa donde nació Bécquer
  - wordType: questions; quotes
    form: verb + subject
    example: —Sí —dijo el ateo.
  - wordType: 'verse: what belongs together, apart'
    form: noun… de…
    example: Del salón en el ángulo oscuro
detection:
  - - pos:
        - verb
    - surface: el
    - pos:
        - noun
  - - pos:
        - verb
    - surface: la
    - pos:
        - noun
related:
  - es:grammar:emphatic-order
  - es:grammar:reporting-verbs
---

**Volverán las oscuras golondrinas / en tu balcón sus nidos a colgar.** So begins the best-known poem by Gustavo Adolfo Bécquer (1836–1870). Who will return? The dark swallows. And what will they do? Hang their nests on your balcony. Verse has moved everything.

But the subject at the end is not only for poets. In plain Spanish it comes last when it is the news:

- **Llegó** la primavera. Spring has come.
- **Falta** un vaso. There's a glass missing.
- **Me duele** la espalda. My back hurts.

**After a place**: **En la capilla dormía un peregrino.** In the chapel a pilgrim was sleeping.

**In a relative clause**, if the subject is long or heavy: **la casa donde nació el poeta**.

**With quotations**: —No creo —**dijo el ateo**.

When you read a hard line, find the **verb**, look at its person, and ask who.

- _En una noche oscura… salí sin ser notada_ (San Juan de la Cruz): **yo** salí.

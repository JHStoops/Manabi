---
key: es:grammar:proverbs-grammar
level: C1
pattern: quien mal anda, mal acaba
meaning: how proverbs are built
themes:
  - style
  - connecting
  - pronouns
  - subjunctive
formation:
  - wordType: he who…
    form: quien, el que + verb, + verb
    example: Quien calla, otorga.
  - wordType: the more… the more
    form: a más…, más…; cuanto más…, más…
    example: A más prisa, más vagar.
  - wordType: better X than Y
    form: más vale X que Y
    example: Más vale tarde que nunca.
  - wordType: no verb at all
    form: noun, noun
    example: De tal palo, tal astilla.
  - wordType: even if (inverted)
    form: aunque + subjunctive
    example: Aunque la mona se vista de seda…
  - wordType: neither… nor; there is no
    form: no hay… que…, ni… ni…
    example: No hay mal que por bien no venga.
  - wordType: only the first half
    form: …ya sabes
    example: A buen entendedor…
detection:
  - - surface: más
    - surface: vale
  - - surface: quien
    - pos:
        - verb
  - - surface: no
    - surface: hay
    - surface: mal
related:
  - es:grammar:idioms-c1
  - es:grammar:quien-relative
  - es:grammar:cuanto-mas-mas
  - es:grammar:word-order-verse
---

Proverbs keep grammar that everyday speech has lost: that is why they stick.

**Quien** with no antecedent: "he who". **Quien mal anda, mal acaba**, "He who lives badly ends badly". The adverb comes before the verb. **Quien calla, otorga**, silence means consent. The comma between subject and verb is allowed only in this kind of saying.

**Más vale… que…**: **Más vale tarde que nunca. Más vale pájaro en mano que ciento volando**, "A bird in the hand is worth two in the bush".

**No verb**: **De tal palo, tal astilla**, "Like father, like son" (a chip off the old block). **A mal tiempo, buena cara**, put on a brave face.

**A subjunctive**: **Aunque la mona se vista de seda, mona se queda**, "A monkey in silk is still a monkey". **No hay mal que por bien no venga**, "Every cloud has a silver lining".

**Often only half is said**: **A buen entendedor…** (pocas palabras bastan). "A word to the wise…" **Más vale tarde…**

A proverb may introduce itself: **Como dice el refrán…**

---
key: es:grammar:cabe-decir
level: C1
pattern: cabe decir, conviene recordar
meaning: impersonal verbs that guide an argument
themes:
  - verbs
  - style
  - connecting
formation:
  - wordType: it may be said, asked
    form: cabe + infinitive
    example: cabe preguntarse
  - wordType: it is worth, advisable
    form: conviene, vale la pena + infinitive
    example: conviene recordar
  - wordType: it must be stressed
    form: hay que, es preciso, es menester + infinitive
    example: hay que subrayar
  - wordType: there is no denying
    form: no cabe duda de que, no se puede negar que + indicative
    example: no cabe duda de que
  - wordType: suffice it to say
    form: basta con + infinitive
    example: basta con leer
  - wordType: it goes without saying
    form: huelga decir, ni que decir tiene
    example: huelga decir que
  - wordType: it should be done
    form: cabe, conviene que + subjunctive
    example: conviene que se sepa
detection:
  - - base: caber
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: convenir
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - surface: cabe
    - surface: duda
  - - surface: huelga
related:
  - es:grammar:hedging
  - es:grammar:discourse-c1
  - es:grammar:impersonal-se-review
  - es:grammar:connectors-argument
---

An essay in Spanish avoids **yo**. These verbs, all in the third person, let the argument speak for itself.

**Cabe** (from **caber**, "to fit"): there is room for…

- **Cabe preguntarse** si es justo. One may ask whether it's fair.
- **Cabe destacar** que… It should be highlighted that…
- **No cabe duda de que** funciona. There is no doubt that it works.

**Conviene**: it is a good idea: **Conviene recordar que es solo un proyecto**.

**Es preciso, es necesario; es menester** (old, solemn): **Es preciso distinguir dos casos**.

**Basta con**: **Basta con mirar los datos**. "You need only look at the data."

**Huelga decir** and **ni que decir tiene**: "needless to say". **Huelga** is not a strike here, but the verb **holgar**.

**Hoy por hoy**, "as things stand", dates your claim.

After **que**: a fact takes the indicative (**cabe recordar que es caro**); something to be done takes the subjunctive (**conviene que lo sepan**).

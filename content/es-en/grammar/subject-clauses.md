---
key: es:grammar:subject-clauses
level: C2
pattern: que lo diga él no basta
meaning: a whole clause as the subject
themes:
  - connecting
  - subjunctive
  - style
  - verbs
formation:
  - wordType: that he says so is not enough
    form: que + subjunctive + verb
    example: Que lo diga él no basta.
  - wordType: with the article
    form: el que + subjunctive
    example: el que lo diga él
  - wordType: the fact that
    form: el hecho de que + subj./ind.
    example: el hecho de que venga
  - wordType: who, what, whether
    form: quién, qué, si + indicative
    example: Quién lo hizo es un misterio.
  - wordType: 'do it: the doing'
    form: infinitive
    example: Dialogar es ceder.
  - wordType: new information comes last
    form: verb + que
    example: Me sorprende que calle.
  - wordType: agreement
    form: singular, masculine
    example: es bueno que…
detection:
  - - surface: el
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: basta
  - - surface: hecho
    - surface: de
    - surface: que
related:
  - es:grammar:el-hecho-de-que
  - es:grammar:subjunctive-value-judgement
  - es:grammar:no-es-que
  - es:grammar:emphatic-order
---

What isn't enough? **[Que lo diga él] no basta.** The whole clause in brackets is the subject.

**At the front**, the clause is known ground, and takes the **subjunctive**, even if it's true:

- **Que haya mediación es una buena noticia.** That there is mediation is good news.
- **El que** no **respondan** me preocupa. The fact that they don't answer worries me.
- **El hecho de que** España **sea** miembro ayuda.

**After the verb**, the mood depends as usual on the verb: **Es evidente que hay un acuerdo** (fact), **Es bueno que haya un acuerdo** (judgment).

**Indirect questions** can be subjects as well, in the indicative: **Quién pagará no está claro. Si aceptarán o no depende de ustedes.**

**English "it"** has no translation: **Me extraña que no vengan**: "It surprises me…" Never _Lo me extraña_.

**Two clauses** as subject still take a singular verb: **Que venga y que hable me parece bien.**

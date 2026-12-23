---
key: es:grammar:queria-que
level: B1
pattern: quería que me ayudara
meaning: wanting something of someone, in the past
themes:
  - subjunctive
  - past
  - verbs
formation:
  - wordType: wanted
    form: quería que + past subjunctive
    example: Quería que vinieras.
  - wordType: hoped, needed, preferred
    form: esperaba, necesitaba, prefería que
    example: Esperaba que llamaras.
  - wordType: felt
    form: me gustaba, me molestaba, me daba miedo que
    example: Me gustaba que cantara.
  - wordType: for, before, without, in the past
    form: para que, antes de que, sin que + -ra
    example: para que durmiera
  - wordType: did not believe
    form: no creía que + -ra
    example: No creía que fuera cierto.
  - wordType: same person
    form: infinitive
    example: Quería dormir.
detection:
  - - surface: quería
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: queríamos
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: querían
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: esperaba
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:querer-que
  - es:grammar:imperfect-subjunctive
  - es:grammar:para-que
---

Everything that you learned to say with the present subjunctive can now be told in a story. Only the tenses move.

- Mi abuela quiere que la **escuche**. → Mi abuela quería que la **escuchara**.
- Me lee para que me **duerma**. → Me leía para que me **durmiera**.
- Se va antes de que **salga** el sol. → Se fue antes de que **saliera** el sol.
- Me gusta que me **cuentes** historias. → Me gustaba que me **contaras** historias.

A simple rule: if the first verb is in the imperfect, the simple past, the pluperfect or the conditional, use the **-ra** form after **que**.

English does not show the change: "She wants me to listen", "She wanted me to listen".

With the same person, still the infinitive: **Quería escucharla**.

**Cuando, en cuanto** and **hasta que** are different: in the past they speak of facts and take the indicative: **Me leyó hasta que me dormí**.

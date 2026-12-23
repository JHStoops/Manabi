---
key: es:grammar:opinion-phrases-b1
level: B1
pattern: me parece que, no me parece que
meaning: opinions, for and against
themes:
  - style
  - connecting
  - subjunctive
formation:
  - wordType: in my opinion
    form: en mi opinión, a mi juicio, desde mi punto de vista
    example: en mi opinión
  - wordType: I think
    form: creo, pienso, opino, considero que + indicative
    example: Opino que sí.
  - wordType: it seems to me
    form: me parece que / me parece + adjective + que
    example: Me parece injusto que…
  - wordType: 'judging a fact: subjunctive'
    form: me parece bien, mal, justo, lógico que + subjunctive
    example: Me parece bien que voten.
  - wordType: I consider it…
    form: lo considero, lo veo, lo encuentro + adjective
    example: Lo considero justo.
  - wordType: ordering ideas
    form: en primer lugar, además, por último
    example: en primer lugar
detection:
  - - surface: en
    - surface: mi
    - surface: opinión
  - - surface: punto
    - surface: de
    - surface: vista
  - - surface: me
    - surface: parece
    - surface: que
  - - surface: me
    - surface: parece
    - pos:
        - adjective
    - surface: que
related:
  - es:grammar:creer-que
  - es:grammar:dudo-vs-creo
  - es:grammar:agree-disagree
---

**Creo que** is fine, but in a debate you need more than one key.

- **En mi opinión**, la reforma es necesaria.
- **Desde mi punto de vista**, es un error. From my point of view…
- **Opino que** el presidente debe irse.

Watch **parecer**. On its own it gives an opinion about **what is so**: indicative.

- Me parece que **van** a ganar. I think they're going to win.

With an adjective, or **bien** and **mal**, it **judges**: subjunctive.

- Me parece bien que **bajen** los impuestos. I think it's good that they are lowering taxes.
- Me parece injusto que no **podamos** votar.

You can also judge a thing directly: **Lo considero un error. La veo difícil.** The adjective agrees.

To build your case: **En primer lugar… Además… Por otro lado… Por último… En resumen…**

And to be polite: **Puede que me equivoque, pero…**, "I may be wrong, but…".

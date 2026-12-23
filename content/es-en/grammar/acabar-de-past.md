---
key: es:grammar:acabar-de-past
level: C1
pattern: acababa de salir, no acabo de entender
meaning: had just, and not quite
themes:
  - past
  - time
  - verbs
formation:
  - wordType: have just
    form: acabo de + infinitive
    example: Acabo de verlo.
  - wordType: had just
    form: acababa de + infinitive
    example: Acababa de salir.
  - wordType: when I've just…
    form: recién + participle; nada más + infinitive
    example: recién pintado
  - wordType: can't quite
    form: no acabar de + infinitive
    example: No acabo de entenderlo.
  - wordType: finished doing
    form: acabé de + infinitive
    example: Acabé de leerlo ayer.
  - wordType: get rid of; run out
    form: acabar con; acabarse
    example: Se acabó el pan.
detection:
  - - base: acabar
      pos:
        - verb
    - surface: de
    - pos:
        - verb
        - infinitive
  - - surface: recién
    - pos:
        - verb
        - participle
  - - base: acabar
      pos:
        - verb
    - surface: con
related:
  - es:grammar:acabar-de
  - es:grammar:acabar-por
  - es:grammar:nada-mas-infinitive
  - es:grammar:aspect-choice
---

**Acabo de llegar**, "I've just arrived", is an old friend from A1. Watch what happens in other tenses.

- **Acababa de** salir **cuando** llamaste. I had **just** gone out when you rang. (imperfect: "had just")
- **Acabé de** leerlo ayer. I **finished** reading it yesterday. (preterite: finished)

So the tense changes the meaning of the verb.

**No acabar de** + infinitive is a polite way to say that something is not quite right: **No acabo de entenderlo**, "I don't quite get it". **No me acaba de convencer**, "I'm not entirely convinced".

**Recién** + participle, "newly, just": **pan recién hecho**, fresh bread; **recién casados**, newlyweds; **un recién nacido**. In Latin America it goes with verbs too: **Recién llegó**.

And without **de + infinitive**:

- **acabar con**: to put an end to, to finish off. **Acabaron con las pulgas.** They got rid of the fleas.
- **acabarse**: to run out. **Se acabó el café. ¡Se acabó!** "That's it!"

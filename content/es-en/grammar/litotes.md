---
key: es:grammar:litotes
level: C2
pattern: no es nada tonto
meaning: saying less to mean more
themes:
  - style
  - negation
  - adjectives
formation:
  - wordType: very + the opposite
    form: no (es) nada + adjective
    example: no es nada tonto
  - wordType: quite a few
    form: no poco, no pocos + noun
    example: no pocos problemas
  - wordType: anything but
    form: nada menos que; cualquier cosa menos
    example: cualquier cosa menos sereno
  - wordType: not without
    form: no sin + noun, infinitive
    example: no sin miedo
  - wordType: hardly the most
    form: no es el más… (precisamente)
    example: no es el más listo
  - wordType: more than once
    form: más de una vez, no una vez sino dos
    example: más de una vez
  - wordType: not bad; I don't dislike it
    form: no está mal, no me disgusta
    example: No está nada mal.
detection:
  - - surface: nada
    - pos:
        - adjective
  - - surface: no
    - surface: poco
  - - surface: no
    - surface: pocos
  - - surface: no
    - surface: pocas
  - - surface: no
    - surface: sin
related:
  - es:grammar:softening-c1
  - es:grammar:negative-words-advanced
  - es:grammar:irony-c2
  - es:grammar:emphatic-order
---

Deny the opposite, and you say more than if you had said it straight. That is **litotes**, and Spanish runs on it.

- **No es nada tonto.** He's no fool: he's very clever.
- **No está nada mal.** That's pretty good.
- Hubo **no pocos** problemas. There were quite a few problems.
- Aceptó, **no sin** temor. She accepted, not without fear.
- **Más de uno** lo lamentará. More than one person (that is, many) will be sorry.
- **No me disgusta.** I rather like it.

**No poco** agrees when it goes with a noun: **no poca valentía, no pocas veces**. With a verb it stays still: **Sufrió no poco**.

**The irony** may go the other way: **No es precisamente un genio**, "He's not exactly a genius". **Es cualquier cosa menos sensato**: "anything but sensible".

**Position**: **nada** goes between verb and adjective, and keeps its **no**: **No fue nada fácil**. In **Nada fácil fue**, the front place does the work of **no**.

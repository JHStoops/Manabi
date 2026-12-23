---
key: es:grammar:ethic-dative-c2
level: C2
pattern: no te me vayas, me le dijeron
meaning: pronouns piled up for feeling
themes:
  - pronouns
  - feelings
  - style
formation:
  - wordType: my feelings are in it
    form: me + (second pronoun) + verb
    example: No te me vayas.
  - wordType: the order
    form: se, te/os, me/nos, lo/la/le
    example: Se te me vas a caer.
  - wordType: something happened to mine
    form: se me le + verb (Lat. Am.)
    example: Se me le cayó un diente.
  - wordType: I did it to someone dear (Lat. Am.)
    form: me le + verb
    example: Me le acerqué.
  - wordType: with the whole thing
    form: se, me, te + verb + quantity
    example: Se me comió todo.
  - wordType: take care of him for me
    form: me lo, me la + command
    example: Cuídamelo.
  - wordType: not possible with
    form: me lo + le; three non-reflexive pronouns
    example: (none)
detection:
  - - surface: te
    - surface: me
    - pos:
        - verb
  - - surface: se
    - surface: me
    - pos:
        - verb
  - - surface: me
    - surface: le
    - pos:
        - verb
related:
  - es:grammar:ethic-dative
  - es:grammar:accidental-se-more
  - es:grammar:indirect-reflexive
  - es:grammar:pronoun-redundant
---

A mother says to a sick child: **No te me mueras**. "Don't you die on me." The **te** belongs to the verb (**morirse**); the **me** is love, or fear. Grammar books call it the **ethic dative**. Take it away, and the facts stay the same.

- **No te me enojes.** Please don't be cross with me.
- **El niño no me come.** My child isn't eating (and I'm worried).
- **Se me casó la hija.** My daughter has gone and got married.
- **Cuídamelo.** Look after him for me.

**In much of Latin America** it goes further, with **me le**: **Me le acerqué** (I went up to him), **me le declaré** (I told her I loved her), **Se me le cayó el pelo al perro**.

**Order**: **se** first, then **te**, then **me**, and **lo, la, le** last: **se te me…, te me lo…** Never _me te_ nor _me se_.

**The tone** is warm, worried or cross. It is out of place in formal writing.

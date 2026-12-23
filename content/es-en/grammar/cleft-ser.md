---
key: es:grammar:cleft-ser
level: B2
pattern: fue ayer cuando, es aquí donde
meaning: putting the weight on one part
themes:
  - ser and estar
  - style
  - connecting
formation:
  - wordType: person
    form: ser + person + quien, el que + verb
    example: Fue Ana quien llamó.
  - wordType: thing
    form: ser + thing + lo que, el que + verb
    example: Es el final lo que no me gusta.
  - wordType: time
    form: ser + time + cuando
    example: Fue ayer cuando se estrenó.
  - wordType: place
    form: ser + place + donde
    example: Es aquí donde vive.
  - wordType: manner; reason
    form: ser + así + como; por eso por lo que
    example: Es así como se hace.
  - wordType: 'with a preposition: twice'
    form: fue con ella con quien, es a ti a quien
    example: Es a ti a quien busco.
  - wordType: what I want is
    form: lo que + verb + es + noun, infinitive, que
    example: Lo que quiero es dormir.
detection:
  - - base: ser
      pos:
        - verb
    - surface: quien
  - - surface: fue
    - surface: cuando
  - - surface: es
    - surface: donde
  - - surface: lo
    - surface: que
    - pos:
        - verb
    - surface: es
related:
  - es:grammar:lo-que-clauses
  - es:grammar:relative-que-prep
  - es:grammar:pronoun-redundant
---

**Ana wrote the script.** With your voice you can say **ANA** louder. In writing you use **ser**: **Fue Ana quien escribió el guion.** "It was Ana who wrote the script."

English uses **that** or **who** for everything. Spanish chooses a word for each kind:

- person → **quien, el que**: **Fue él quien** me lo dijo.
- time → **cuando**: **Fue en 1990 cuando** se conocieron.
- place → **donde**: **Es aquí donde** grabaron la serie.
- manner → **como**: **Fue así como** empezó todo.

A preposition is said twice: **Es contigo con quien quiero hablar**, "It's you I want to talk to". **Es a ti a quien** busco.

**Ser** usually keeps the tense of the other verb: **fue… llamó, es… vive**.

The other way round, begin with **lo que, el que**: **Lo que me gusta es el suspense.** "What I like is the suspense."

In parts of Latin America you hear **Fue ayer que llegó**. It is common there, but in writing use **cuando**.

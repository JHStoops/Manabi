---
key: es:grammar:gustar-past
level: A2
pattern: me gustó, me encantaron
meaning: saying you liked it
themes:
  - past
  - feelings
  - verbs
formation:
  - wordType: one thing
    form: me, te, le… gustó + noun
    example: Me gustó el concierto.
  - wordType: an action
    form: me, te, le… gustó + infinitive
    example: Me gustó bailar.
  - wordType: more things
    form: me, te, le… gustaron + plural
    example: Me gustaron las canciones.
  - wordType: loving it
    form: encantó, encantaron
    example: Nos encantó la banda.
detection:
  - - base: gustar
      pos:
        - verb
        - preterite
  - - base: encantar
      pos:
        - verb
        - preterite
  - - base: interesar
      pos:
        - verb
        - preterite
related:
  - es:grammar:gustar
  - es:grammar:gustar-family
---

To say how you liked something that is over (a concert, a meal, a trip), use **gustó** or **gustaron**. As in the present, the thing you liked decides the verb, not the person: **me gustó la canción, me gustaron las canciones**.

- ¿Te gustó la película? Did you like the movie?
- A Marta le encantó el concierto. Marta loved the concert.
- No nos gustaron los cócteles. We didn't like the cocktails.
- Me gustó mucho hablar contigo. I really liked talking with you.

Never say **yo gusté** for "I liked".

**Encantar, parecer** and **interesar** work the same way: **El lugar me pareció caro**, "The place seemed expensive to me".

**Me gusta el tango** is about tango in general. **Me gustó el tango** is about one tango, last night.

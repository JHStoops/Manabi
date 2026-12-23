---
key: es:grammar:gustar-verbs-more
level: A2
pattern: me fascina, me sorprende, me molesta
meaning: more verbs like gustar
themes:
  - verbs
  - feelings
  - pronouns
formation:
  - wordType: one thing
    form: me + he/she form
    example: Me fascina el cine.
  - wordType: several things
    form: me + they form
    example: Me fascinan las comedias.
  - wordType: an action
    form: me + he/she form + infinitive
    example: Me molesta esperar.
  - wordType: to whom
    form: a + person + le, les
    example: A Ana le aburren las series.
  - wordType: common verbs
    form: encantar, interesar, sorprender, preocupar, molestar, aburrir
    example: Me preocupa.
detection:
  - - surface: me
    - base: fascinar
      pos:
        - verb
  - - surface: me
    - base: sorprender
      pos:
        - verb
  - - surface: me
    - base: molestar
      pos:
        - verb
  - - surface: me
    - base: aburrir
      pos:
        - verb
  - - surface: le
    - base: fascinar
      pos:
        - verb
  - - surface: le
    - base: molestar
      pos:
        - verb
related:
  - es:grammar:gustar-family
  - es:grammar:gustar
  - es:grammar:a-mi-me-gusta
  - es:grammar:dar-emotion
---

Many verbs of feeling follow **gustar**: the thing does something **to** the person.

- Me fascinan las películas antiguas. Old movies fascinate me.
- A mi hermano le aburre la ópera. Opera bores my brother.
- ¿Te molesta el ruido? Does the noise bother you?
- Nos sorprendió el final. The ending surprised us.

English has the same order here, "The noise bothers me", so think of these verbs, and not of "I like".

The verb agrees with the thing, not with the person: **me preocupan mis hijos**.

With an infinitive, it is always singular: **Me encanta ver series**.

They work in every tense: **Me encantaba esa serie, Me encantó la película, Te va a encantar**.

Some also have a form with **se**, where the person is the subject: **Me aburro**, "I'm bored"; **Me preocupo por ti**, "I worry about you".

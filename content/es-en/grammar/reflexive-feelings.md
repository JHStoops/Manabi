---
key: es:grammar:reflexive-feelings
level: A1
pattern: me aburro, me preocupo
meaning: verbs for getting bored, worried, angry
themes:
  - verbs
  - feelings
formation:
  - wordType: get bored
    form: aburrirse
    example: Me aburro en casa.
  - wordType: get angry
    form: enojarse con
    example: Se enoja conmigo.
  - wordType: worry
    form: preocuparse por
    example: Se preocupan por mí.
  - wordType: get tired
    form: cansarse
    example: Te cansas mucho.
  - wordType: have fun
    form: divertirse (e → ie)
    example: Me divierto contigo.
detection:
  - - pos:
        - pronoun
    - base: aburrir
      pos:
        - verb
        - present
  - - pos:
        - pronoun
    - base: enojar
      pos:
        - verb
        - present
  - - pos:
        - pronoun
    - base: preocupar
      pos:
        - verb
        - present
  - - pos:
        - pronoun
    - base: cansar
      pos:
        - verb
        - present
  - - pos:
        - pronoun
    - base: divertir
      pos:
        - verb
        - present
related:
  - es:grammar:reflexive-verbs
  - es:grammar:estar-feelings
---

English says "get bored", "get angry", "get tired". Spanish uses one verb with **me, te, se, nos**, like **me levanto**: **me aburro, te enojas, se cansa, nos preocupamos**.

- Me aburro los domingos. I get bored on Sundays.
- Mi jefe se enoja fácilmente. My boss gets angry easily.
- Nos divertimos mucho. We have a lot of fun.
- No me atrevo a preguntar. I don't dare to ask.

Learn the small word that comes next: **enojarse con** someone, **preocuparse por** something, **atreverse a** do something.

**Estar** tells you how someone is now: **Está enojada**, "She is angry". **Se enoja** tells you that she becomes angry.

Without **me** or **se**, the verb does something to another person: **Mi hermano enoja a mis padres**, "My brother makes my parents angry".

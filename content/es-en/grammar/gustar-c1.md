---
key: es:grammar:gustar-c1
level: C1
pattern: se echa en falta, me consta
meaning: verbs that turn the sentence round
themes:
  - verbs
  - pronouns
  - feelings
formation:
  - wordType: I know for a fact
    form: me consta que + indicative
    example: Me consta que paga.
  - wordType: it's all the same to me
    form: me da igual, me da lo mismo
    example: Me da igual.
  - wordType: I feel like; it makes me sad
    form: me apetece, me provoca; me da pena
    example: Me da pena.
  - wordType: it suits me; concerns me; falls to me
    form: me conviene, me incumbe, me corresponde
    example: Te conviene.
  - wordType: need, have too much
    form: me hace falta, me sobra, me basta
    example: Me sobra tiempo.
  - wordType: be missed
    form: echar en falta, echar de menos
    example: Se echa en falta un parque.
  - wordType: it costs me; it weighs on me
    form: me cuesta, me pesa + infinitive
    example: Me cuesta creerlo.
detection:
  - - surface: me
    - surface: consta
  - - surface: da
    - surface: igual
  - - surface: me
    - surface: cuesta
    - pos:
        - verb
        - infinitive
  - - surface: en
    - surface: falta
related:
  - es:grammar:gustar-verbs-more
  - es:grammar:quedar-resultar
  - es:grammar:indirect-reflexive
---

You know the pattern of **me gusta**. Here are its grown-up cousins.

**Me consta que** + indicative: "I know for a fact". **Me consta que el alcalde lo sabe.**

**Me conviene**: it's in my interest. **Te conviene alquilar**, "You'd be better off renting". **No me incumbe**, "It's no business of mine". **Me corresponde** decidir, "It's up to me".

**Me hace falta, me sobra, me basta**: need, more than enough, enough. **Nos sobran dos sillas.** We have two chairs too many. **Me basta con** tu palabra.

**Dar** makes feelings: **me da pena** (sadness), **miedo, vergüenza, asco, risa, rabia, igual** (I don't mind).

**Me cuesta** + infinitive: "I find it hard". **Me cuesta dormir con el ruido.**

**Echar de menos / en falta**: normal order! **Echo de menos mi barrio. Se echa en falta un parque**: "A park is sorely missed here". In America, **extraño mi barrio**.

After **me da pena que, te conviene que** comes the subjunctive.

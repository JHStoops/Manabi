---
key: es:grammar:opinion-phrases
level: A2
pattern: en mi opinión, estoy de acuerdo
meaning: giving your opinion
themes:
  - style
  - connecting
formation:
  - wordType: I think
    form: creo que, me parece que, para mí
    example: Creo que es tarde.
  - wordType: in my opinion
    form: en mi opinión
    example: En mi opinión, es caro.
  - wordType: I agree
    form: estoy de acuerdo (con…)
    example: Estoy de acuerdo contigo.
  - wordType: I disagree
    form: no estoy de acuerdo (con…)
    example: No estoy de acuerdo.
  - wordType: you are right
    form: tienes razón
    example: Tienes razón.
  - wordType: what do you think?
    form: ¿qué piensas?, ¿qué te parece?
    example: ¿Qué te parece el plan?
  - wordType: it seems… to me
    form: me parece + adjective
    example: Me parece fácil.
detection:
  - - surface: opinión
  - - surface: de
    - surface: acuerdo
  - - surface: me
    - surface: parece
  - - base: tener
      pos:
        - verb
    - surface: razón
related:
  - es:grammar:creer-que
  - es:grammar:cierto-que
  - es:grammar:connectors-contrast
  - es:grammar:parecerse-a
---

In a meeting or at dinner, you need three kinds of phrases.

**To give an opinion**

- Creo que el resumen es muy largo. I think that the summary is very long.
- Me parece una buena idea. It seems like a good idea to me.

**To ask for one**

- ¿Qué te parece la propuesta? What do you think of the proposal?
- ¿Tú qué piensas? What do you think?

**To agree or disagree**

- Estoy de acuerdo con ustedes. I agree with you.
- No estoy de acuerdo. I don't agree.
- Tienes razón, pero… You're right, but…

"I agree" is **estar**, a state, and "to be right" is **tener**: never **soy de acuerdo** or **eres correcto**.

**Me parece** works like **gustar**: **Me parecen caros**, "They seem expensive to me".

To disagree and still be kind, begin with something positive: **Entiendo lo que dices, pero…**

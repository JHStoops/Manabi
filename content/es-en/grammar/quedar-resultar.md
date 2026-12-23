---
key: es:grammar:quedar-resultar
level: C1
pattern: quedó herido, resultó ser
meaning: ending up, turning out
themes:
  - verbs
  - ser and estar
  - past
formation:
  - wordType: be left, end up (state)
    form: quedar(se) + adjective, participle
    example: Quedó ciego.
  - wordType: turn out (to be)
    form: resultar (ser) + adjective, noun
    example: Resultó ser falso.
  - wordType: come out of it
    form: salir + adjective, participle
    example: Salió ileso.
  - wordType: be, in accidents and prizes
    form: resultar + participle
    example: Resultó herido.
  - wordType: it turns out that
    form: resulta que + indicative
    example: Resulta que es médica.
  - wordType: be still to do
    form: quedar por + infinitive
    example: Queda mucho por hacer.
  - wordType: seem to me
    form: me resulta + adjective
    example: Me resulta difícil.
detection:
  - - base: quedar
      pos:
        - verb
    - pos:
        - adjective
  - - base: quedar
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - base: resultar
      pos:
        - verb
  - - surface: queda
    - surface: por
related:
  - es:grammar:dejar-participle
  - es:grammar:verbs-of-change-more
  - es:grammar:estar-participle-health
---

After the crash, how was everybody? Three verbs tell the outcome.

**Quedar(se)**: the state that remains. **Quedó ciego**, he was left blind. **Quedaron atrapados**, they were trapped. **Me quedé sin voz**, I lost my voice.

**Resultar**: what we find out in the end.

- **El tumor resultó ser benigno.** The tumor turned out to be benign.
- **Dos personas resultaron heridas.** Two people were injured. (news style)

**Salir**: how you come out of a test or a danger. **Salió ileso**, he came out unhurt. **Salió elegida**, she was elected.

**Me resulta** + adjective is a more elegant **me parece**: **Me resulta raro**, "I find it odd". **Me resulta imposible ir.**

**Quedar por** + infinitive: still to be done. **Quedan tres pacientes por ver**, "There are three patients still to see".

And do not forget the old uses: **quedan dos** (two are left), **me queda bien** (it suits me), **quedamos a las seis**.

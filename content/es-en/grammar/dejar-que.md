---
key: es:grammar:dejar-que
level: B1
pattern: deja que te ayude
meaning: letting someone do something
themes:
  - subjunctive
  - verbs
  - commands
formation:
  - wordType: let someone
    form: dejar que + subjunctive
    example: Deja que te ayude.
  - wordType: the same, shorter
    form: me, te, lo… + dejar + infinitive
    example: Déjame ayudarte.
  - wordType: allow
    form: permitir que / permitir + infinitive
    example: No permito que grites.
  - wordType: make, get someone to
    form: hacer que + subjunctive
    example: Haz que coma.
  - wordType: prevent
    form: evitar que + subjunctive
    example: para evitar que caiga
detection:
  - - base: dejar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: permitir
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: hacer
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: déjame
related:
  - es:grammar:pedir-que
  - es:grammar:infinitive-or-que
  - es:grammar:commands-pronouns
---

To let, to allow, to make somebody do something: these verbs act on another person, so they take the subjunctive.

- Deja que te ayude. Let me help you.
- No permitas que te hablen así. Don't let them talk to you like that.
- El ruido hace que me duela la cabeza. The noise makes my head hurt.

With **dejar** and **permitir** there is a shorter way, with a pronoun and the infinitive, and it is just as good:

- Déjame ayudarte. Let me help you.
- Mis padres no me dejan salir. My parents don't let me go out.
- ¿Me permite pasar? May I come through?

Be careful with **dejar de**, which you know: **Deja de gritar**, "Stop shouting".

**Dejar** alone also means "to leave": **Dejé las llaves en casa**. And **Déjame en paz** is "Leave me alone".

**Evitar que** is to stop something from happening: **Hay que evitar que caigan**.

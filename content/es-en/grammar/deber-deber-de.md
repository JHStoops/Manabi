---
key: es:grammar:deber-deber-de
level: B2
pattern: debió de salir, debería haber salido
meaning: must have, should have
themes:
  - verbs
  - past
formation:
  - wordType: 'has to: duty'
    form: deber + infinitive
    example: Debes firmar.
  - wordType: 'must be: a guess'
    form: deber (de) + infinitive
    example: Debe de ser tarde.
  - wordType: 'must have done: a guess'
    form: deber (de) + haber + participle
    example: Debe de haber salido.
  - wordType: the same, about a finished past
    form: debió (de) + infinitive
    example: Debió de salir.
  - wordType: should have
    form: debería, debió haber + participle
    example: Debió haber firmado.
  - wordType: can't be, can't have
    form: no puede ser, no puede haber + participle
    example: No puede ser.
detection:
  - - base: deber
      pos:
        - verb
    - surface: de
    - pos:
        - verb
        - infinitive
  - - base: deber
      pos:
        - verb
    - surface: haber
    - pos:
        - verb
        - participle
  - - base: deber
      pos:
        - verb
        - preterite
related:
  - es:grammar:deber-de
  - es:grammar:perfect-modals
  - es:grammar:conditional-probability
---

One English "must", two Spanish ideas.

**Duty: deber** + infinitive. **Usted debe firmar aquí.** You must sign here.

**A good guess: deber de** + infinitive. **Deben de ser las diez.** It must be ten o'clock.

That is the rule for careful writing. In fact many people drop the **de** in the guess: **Deben ser las diez**. The opposite is a mistake: never **debes de firmar** for a duty.

**A guess about the past.** Put the second verb back in time, or the first:

- **Debe de haber aceptado** la oferta. He must have accepted the offer.
- **Debió de aceptar** la oferta. (the same)

**A reproach.** "Should have" is **debería haber**, or **debió haber**:

- El mediador **debió haber hablado** antes. The mediator should have spoken sooner.

The opposite of the guess "must be" is **no puede ser**: **No puede ser tan caro**, "It can't be so expensive". **No debe ser** means "it should not be".

---
key: es:grammar:de-haber
level: B2
pattern: de haberlo sabido, de ser así
meaning: if, without si
themes:
  - conditions
  - style
  - past
formation:
  - wordType: if I had known
    form: de + haber + participle
    example: de haberlo sabido
  - wordType: if it is so, were so
    form: de ser así, de ser necesario
    example: de ser así
  - wordType: if not
    form: de no + infinitive, de lo contrario
    example: de no haber venido
  - wordType: if you go on like this
    form: gerund
    example: siguiendo así
  - wordType: with these conditions
    form: con, sin + noun
    example: con más tiempo
  - wordType: I'd have…
    form: habría, hubiera + participle
    example: De saberlo, habría ido.
detection:
  - - surface: de
    - surface: haber
    - pos:
        - verb
        - participle
  - - surface: de
    - surface: ser
    - surface: así
  - - surface: de
    - surface: lo
    - surface: contrario
related:
  - es:grammar:si-past
  - es:grammar:mixed-conditions
  - es:grammar:haber-infinitive
  - es:grammar:al-gerund-condition
---

**Si** is not the only door to a condition. In careful Spanish, **de** + infinitive does the work in fewer words.

- **De haberlo sabido**, no habría firmado. Had I known, I wouldn't have signed.
- **De no haber sido** por usted, habría perdido el puesto. Had it not been for you, I'd have lost the job.

It has no person: **de haberlo sabido** may be I, you or they. The other half tells you.

With a plain infinitive, it looks at now or the future:

- **De ser así**, aceptamos. If that is so, we accept.
- **De ser necesario**, trabajaré los sábados. If necessary…

**De lo contrario** is "otherwise": **Firme hoy; de lo contrario, perderá la vacante**.

Pronouns join **haber**: **de haberme avisado**.

It cannot take the place of every **si**. Use it for conditions that did not happen, or are uncertain; not for habits: **Si llueve, voy en bus**, never **de llover** for something you do each time.

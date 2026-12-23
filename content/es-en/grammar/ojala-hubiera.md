---
key: es:grammar:ojala-hubiera
level: B2
pattern: ojalá hubiera, quién pudiera
meaning: wishes about the past
themes:
  - subjunctive
  - past
  - feelings
formation:
  - wordType: possible wish
    form: ojalá (que) + present subjunctive
    example: Ojalá venga.
  - wordType: unlikely, untrue now
    form: ojalá + -ra
    example: Ojalá viniera.
  - wordType: too late
    form: ojalá + hubiera + participle
    example: Ojalá hubiera venido.
  - wordType: maybe it happened
    form: ojalá + haya + participle
    example: Ojalá haya venido.
  - wordType: if only I could
    form: quién + -ra, hubiera
    example: ¡Quién pudiera!
  - wordType: I wish (that)
    form: me gustaría, me habría gustado que + -ra
    example: Me gustaría que vinieras.
detection:
  - - surface: ojalá
    - surface: hubiera
  - - surface: ojalá
    - pos:
        - verb
        - subjunctive
  - - surface: quién
    - surface: pudiera
  - - surface: quién
    - surface: fuera
related:
  - es:grammar:imperfect-subjunctive
  - es:grammar:pluperfect-subjunctive
  - es:grammar:independent-subjunctive
---

**Ojalá** came from Arabic, from a phrase about the will of God. It always takes the subjunctive, and the tense tells how much hope there is.

- **Ojalá llueva** mañana. I hope it rains tomorrow. (it may)
- **Ojalá lloviera** más aquí. I wish it rained more here. (it doesn't)
- **Ojalá hubiera llovido.** I wish it had rained. (too late)

And one for what you don't know yet: **Ojalá hayan llegado bien**, "I hope they've arrived safely".

**Quién + -ra** envies or dreams. It speaks of **yo**, though the verb looks like the third person:

- **¡Quién fuera** rico! If only I were rich!
- **¡Quién hubiera estado** allí! If only I'd been there!

"I wish" + another person: **Me gustaría que me creyeras**, "I wish you believed me". For the past: **Me habría gustado que vinieras**.

**Ojalá** alone is a full answer: **—¿Vas a ganar? —¡Ojalá!** In Latin America **ojalá que** is just as common.

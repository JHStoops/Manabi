---
key: es:grammar:independent-subjunctive
level: B2
pattern: que yo sepa, digan lo que digan
meaning: set phrases in the subjunctive
themes:
  - subjunctive
  - style
  - feelings
formation:
  - wordType: as far as I know, remember
    form: que yo sepa, que yo recuerde
    example: que yo sepa
  - wordType: wishes
    form: que + subjunctive
    example: Que te mejores.
  - wordType: pass on an order
    form: que + subjunctive
    example: Que pase.
  - wordType: God and luck
    form: Dios te bendiga, viva, maldita sea
    example: ¡Viva la libertad!
  - wordType: come what may
    form: sea como sea, cueste lo que cueste
    example: cueste lo que cueste
  - wordType: or rather; so to say
    form: mejor dicho; digamos; por así decirlo
    example: digamos
  - wordType: as if! who knows
    form: ni que + -ra; vaya usted a saber
    example: ¡Ni que fuera rico!
detection:
  - - surface: que
    - surface: yo
    - surface: sepa
  - - surface: cueste
    - surface: lo
    - surface: que
  - - surface: sea
    - surface: como
    - surface: sea
  - - surface: ni
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: digamos
related:
  - es:grammar:ojala-hubiera
  - es:grammar:concession-si-bien
  - es:grammar:subjunctive-emotion
---

The subjunctive usually depends on another verb. In these phrases it stands alone. Learn them whole.

**Limits:** **Que yo sepa**, no han vuelto. As far as I know, they haven't come back. **Que yo recuerde**, as far as I remember.

**Wishes**, with **que**: **Que te mejores**, get well soon. **Que descanses**, sleep well. **Que aproveche**, enjoy your meal. **Que tengas suerte.** Behind it is an invisible **espero**.

**An order for somebody else:** **Que pase el siguiente**, "Let the next one come in". **Que se calle**, "Tell him to be quiet".

**No matter what:** **Cueste lo que cueste**, whatever it costs. **Sea como sea**, one way or another.

**Shouts:** **¡Viva la república!** Long live the republic! **¡Maldita sea!** Damn it!

**Ni que** + -ra makes fun: **¡Ni que fuera yo tu criado!** "As if I were your servant!"

**In talk:** **Es, digamos, un poco raro.** "He is, let's say, a bit odd." **Vaya usted a saber**, "who knows".

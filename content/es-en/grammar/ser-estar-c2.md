---
key: es:grammar:ser-estar-c2
level: C2
pattern: estar que trina, es de admirar
meaning: fixed uses of ser and estar
themes:
  - ser and estar
  - style
  - verbs
formation:
  - wordType: be in such a state that
    form: estar que + verb
    example: Está que trina.
  - wordType: be worthy of, to be expected
    form: ser de + infinitive
    example: Es de admirar.
  - wordType: be for, call for
    form: no es para tanto, es para + infinitive
    example: No es para tanto.
  - wordType: be the kind who
    form: ser de los que + verb
    example: Soy de los que madrugan.
  - wordType: be in favor of; be in the mood for
    form: estar por, estar para
    example: No estoy para bromas.
  - wordType: be a case of; if it weren't
    form: es que, a no ser por; sea… sea
    example: a no ser por ti
  - wordType: what's become of?
    form: ser de + person
    example: ¿Qué fue de ella?
detection:
  - - base: estar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
  - - base: ser
      pos:
        - verb
    - surface: de
    - pos:
        - verb
        - infinitive
  - - surface: para
    - surface: tanto
  - - surface: de
    - surface: los
    - surface: que
related:
  - es:grammar:ser-estar-c1
  - es:grammar:ser-estar-advanced
  - es:grammar:ser-de-estar-en
---

You know what **ser** and **estar** mean. These phrases use them for something else.

**Estar que + verb**: a state described by its effects. **Mi jefa está que trina**: she's hopping mad (**trinar** is what a bird does). **Está que arde**: the situation is red-hot. **Está que se cae**: he can hardly stand.

**Ser de + infinitive**: what a thing deserves or what one can expect. **Es de admirar su paciencia**, "Her patience is to be admired". **Era de esperar**, "It was to be expected". **Es de suponer que vendrá**, "Presumably she'll come".

**Ser para**: **No es para tanto**, "It's not such a big deal". **Es para llorar**, "It's enough to make you cry".

**Ser de los que + plural**: **Es de los que nunca se ríen**. He's the kind who never laughs.

**Estar para**: **No estoy para bromas**, "I'm in no mood for jokes". **Estar por**: **Estoy por irme**, "I'm half inclined to go".

**¿Qué fue de…?** "What became of…?"

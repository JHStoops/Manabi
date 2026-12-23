---
key: es:grammar:accidental-se-more
level: B1
pattern: se nos quemó la comida
meaning: accidents and whose they are
themes:
  - verbs
  - pronouns
  - past
formation:
  - wordType: it happened
    form: se + verb
    example: Se quemó la comida.
  - wordType: … to me, us
    form: se + me, te, le, nos, les + verb
    example: Se nos quemó la comida.
  - wordType: the verb agrees with the thing
    form: cayó / cayeron
    example: Se me cayeron los platos.
  - wordType: common ones
    form: caer, romper, perder, olvidar, acabar, morir
    example: se me acabó
  - wordType: it occurs to me
    form: se me ocurre
    example: Se me ocurre una idea.
  - wordType: other tenses
    form: se me ha…, se me va a…
    example: se me va a caer
detection:
  - - surface: se
    - surface: me
    - pos:
        - verb
  - - surface: se
    - surface: nos
    - pos:
        - verb
  - - surface: se
    - surface: le
    - pos:
        - verb
  - - surface: se
    - surface: les
    - pos:
        - verb
related:
  - es:grammar:accidental-se
  - es:grammar:double-object-se
  - es:grammar:reflexive-past
---

**Rompí el vaso** says that you broke it, and perhaps you wanted to. **Se me rompió el vaso** says that the glass broke, and that poor you were there. It is the honest way to tell an accident, and also the favorite of children.

- Se nos quemó la comida. Our food got burned.
- A Luis se le perdieron las llaves. Luis lost his keys.
- Se me ha muerto la planta. My plant has died on me.

Three pieces, always in this order: **se**, the person (**me, te, le, nos, les**), and the verb. The verb looks at the **thing**: **se me cayó el plato, se me cayeron los platos**.

To name the person, begin with **a**: **A mi madre se le olvidó**.

It is not only for accidents. **Se me acabó el café**, "I've run out of coffee"; **Se me ocurrió una idea**, "I had an idea"; **Se me hace tarde**, "I'm running late".

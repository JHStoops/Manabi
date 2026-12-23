---
key: es:grammar:past-contrast
level: B1
pattern: salí, salía, había salido
meaning: three past tenses in one story
themes:
  - past
  - time
  - style
formation:
  - wordType: the next event
    form: simple past
    example: Oyó un ruido.
  - wordType: the scene, what was going on
    form: imperfect
    example: Era de noche. Dormía.
  - wordType: what had happened before
    form: pluperfect
    example: Alguien había entrado.
  - wordType: the scene with a gerund
    form: estaba + gerund
    example: Estaba durmiendo.
  - wordType: words that help
    form: de repente, mientras, antes, ya
    example: de repente
detection:
  - - pos:
        - verb
        - preterite
    - surface: había
    - pos:
        - verb
        - participle
  - - surface: habían
    - pos:
        - verb
        - participle
    - pos:
        - verb
        - preterite
related:
  - es:grammar:preterite-vs-imperfect
  - es:grammar:pluperfect
  - es:grammar:past-progressive
---

A good story in Spanish needs three past tenses. Look at this one.

- **Era** medianoche y **llovía**. It was midnight, and it was raining. (scene)
- Marta **dormía**. Marta was asleep. (scene)
- De repente **oyó** un ruido y **se levantó**. Suddenly she heard a noise and got up. (events)
- Alguien **había abierto** la ventana. Somebody had opened the window. (before)

The simple past moves the story on, step by step. If you take away the other verbs, you still have the story: she heard, she got up.

The imperfect stops the clock and lets you look around.

The pluperfect goes back.

One change of tense can change the facts: **Cuando llegué, se fue** (I arrived, and then he left), **Cuando llegué, se iba** (he was just leaving), **Cuando llegué, se había ido** (he wasn't there any more).

Ask of each verb: next step, picture, or earlier?

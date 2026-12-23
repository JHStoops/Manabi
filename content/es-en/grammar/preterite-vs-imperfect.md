---
key: es:grammar:preterite-vs-imperfect
level: A2
pattern: llovía cuando salí
meaning: the two pasts
themes:
  - past
  - verbs
formation:
  - wordType: what happened, once
    form: simple past
    example: Ayer compré una lámpara.
  - wordType: how it used to be
    form: imperfect
    example: Antes comprábamos aquí.
  - wordType: the background
    form: imperfect
    example: Llovía. Era tarde.
  - wordType: it was going on…
    form: imperfect + cuando + simple past
    example: Dormía cuando llamaste.
  - wordType: from start to end
    form: simple past
    example: Viví allí dos años.
detection:
  - - pos:
        - verb
        - imperfect
    - surface: cuando
    - pos:
        - verb
        - preterite
related:
  - es:grammar:imperfect
  - es:grammar:preterite-regular
  - es:grammar:imperfect-habit
  - es:grammar:story-past
---

English has one form for "I worked". Spanish makes you choose: **trabajé** or **trabajaba**. Do not ask when it was. Ask how you look at it.

**The simple past** shows an action as a whole. It began and ended, and the story moves on.

- Compré un sofá y lo puse en la sala. I bought a sofa and put it in the living room.
- Trabajé tres años en ese taller. I worked in that workshop for three years.

**The imperfect** goes inside the past, with no beginning or end: a habit, a description, something that was going on.

- Antes trabajaba en un taller. I used to work in a workshop.
- El sillón era viejo e incómodo. The armchair was old and uncomfortable.

Together they make a scene: **Llovía cuando salí**, "It was raining when I left". The rain is the background; leaving is the event.

"Used to", "would always" and "was doing" call for the imperfect. A plain "did" or "was" can be either, so look at the rest of the sentence.

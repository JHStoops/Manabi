---
key: es:grammar:weather-past
level: A2
pattern: hacía frío, llovió
meaning: weather in the past
themes:
  - past
formation:
  - wordType: heat, cold, wind
    form: hacía, hizo + noun
    example: Hacía frío. Hizo mucho frío.
  - wordType: rain
    form: llovía, llovió
    example: Llovía. Llovió dos horas.
  - wordType: snow
    form: nevaba, nevó
    example: Nevó anoche.
  - wordType: clouds
    form: estaba nublado
    example: El cielo estaba nublado.
  - wordType: storms, snowfall
    form: hubo + noun
    example: Hubo una nevada.
detection:
  - - surface: hacía
    - base: calor
  - - surface: hacía
    - base: frío
  - - surface: hacía
    - base: sol
  - - surface: hacía
    - base: viento
  - - surface: hizo
    - base: calor
  - - surface: hizo
    - base: frío
  - - surface: hizo
    - base: sol
  - - surface: hizo
    - base: viento
  - - base: llover
      pos:
        - verb
        - preterite
  - - base: llover
      pos:
        - verb
        - imperfect
  - - base: nevar
      pos:
        - verb
        - preterite
  - - base: nevar
      pos:
        - verb
        - imperfect
related:
  - es:grammar:weather-hace
  - es:grammar:preterite-vs-imperfect
---

The weather shows very well how the two pasts work.

As the **background** of a story, it goes in the imperfect: **Hacía frío y llovía. Me puse el abrigo.** "It was cold and raining. I put on my coat."

As the **news** about a day or a night that is over, it goes in the simple past: **Ayer llovió**, "It rained yesterday"; **Anoche nevó**, "It snowed last night".

- Cuando salimos, hacía sol. When we went out, it was sunny.
- El domingo hizo mucho calor. It was very hot on Sunday.
- En mi pueblo nevaba cada invierno. In my town it used to snow every winter.
- Llovió durante tres días. It rained for three days.

If you say how long it lasted (**dos horas, todo el día**), use the simple past. If you say what it was like when something happened, use the imperfect.

For one day, both can be right: **Ayer hizo frío** gives the news, and **Ayer hacía frío** paints the picture.

**Llover** and **nevar** have one form in each past, with no word for "it".

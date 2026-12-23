---
key: es:grammar:weather-hace
level: A1
pattern: hace calor, llueve
meaning: talking about the weather
themes:
  - verbs
formation:
  - wordType: heat, cold, sun, wind
    form: hace + noun
    example: Hace calor. Hace viento.
  - wordType: rain
    form: llueve
    example: Llueve mucho.
  - wordType: clouds
    form: está nublado
    example: Hoy está nublado.
  - wordType: question
    form: ¿Qué tiempo hace?
    example: ¿Qué tiempo hace en Lima?
detection:
  - - surface: hace
    - base: calor
  - - surface: hace
    - base: frío
  - - surface: hace
    - base: sol
  - - surface: hace
    - base: viento
  - - surface: hace
    - base: fresco
  - - surface: llueve
  - - surface: está
    - base: nublado
---

For the weather, English says "it is". Spanish says **hace**, "it makes", with a noun: **Hace calor** (it is hot), **hace frío** (it is cold), **hace sol** (it is sunny), **hace viento** (it is windy). The form is always **hace**, and there is no word for "it".

Rain has its own verb: **Llueve**, "it rains" or "it is raining". For clouds, use **estar**: **Está nublado**.

- ¿Qué tiempo hace hoy? What is the weather like today?
- En invierno hace frío. In winter it is cold.
- Hoy hace buen tiempo. The weather is nice today.

You will also hear **¿Cómo está el clima?** for the question, and **Hay sol** or **Hay viento**.

**Hace calor** is for the weather. For a person, it is **Tengo calor**, "I am hot".

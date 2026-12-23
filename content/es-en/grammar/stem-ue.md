---
key: es:grammar:stem-ue
level: A1
pattern: puedo, puedes, puede
meaning: verbs that change o to ue
themes:
  - verbs
formation:
  - wordType: yo
    form: o → ue
    example: puedo, vuelvo, duermo
  - wordType: tú
    form: o → ue
    example: puedes, vuelves, duermes
  - wordType: usted, él, ella
    form: o → ue
    example: puede, vuelve, duerme
  - wordType: nosotros
    form: no change
    example: podemos, volvemos, dormimos
  - wordType: ustedes, ellos, ellas
    form: o → ue
    example: pueden, vuelven, duermen
  - wordType: jugar
    form: u → ue
    example: juego, juegas, juega, jugamos, juegan
detection:
  - - base: poder
      pos:
        - verb
        - present
  - - base: volver
      pos:
        - verb
        - present
  - - base: dormir
      pos:
        - verb
        - present
  - - base: encontrar
      pos:
        - verb
        - present
  - - base: recordar
      pos:
        - verb
        - present
  - - base: costar
      pos:
        - verb
        - present
  - - base: jugar
      pos:
        - verb
        - present
  - - base: contar
      pos:
        - verb
        - present
  - - base: soler
      pos:
        - verb
        - present
related:
  - es:grammar:stem-ie
---

This is the partner of **quiero**. In these verbs the **o** becomes **ue** in every form but **nosotros**: **poder**, **puedo**, but **podemos**.

Verbs that do it: **poder** (can), **volver** (to return), **dormir** (to sleep), **encontrar** (to find), **recordar** (to remember), **costar** (to cost), **contar** (to count, to tell), **acostarse** (to go to bed), **llover** (to rain: **llueve**). **Jugar** (to play) changes its **u**: **juego**, but **jugamos**.

- Duermo ocho horas. I sleep eight hours.
- ¿Cuánto cuesta la pelota? How much does the ball cost?
- No recordamos su nombre. We don't remember his name.
- Me acuesto a las once. I go to bed at eleven.

**Soler** with a second verb says what you usually do: **Suelo correr en el parque**, "I usually run in the park".

You will hear both **jugar fútbol** and **jugar al fútbol**.

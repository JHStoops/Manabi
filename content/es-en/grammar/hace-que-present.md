---
key: es:grammar:hace-que-present
level: A2
pattern: hace dos años que vivo aquí
meaning: how long something has been going on
themes:
  - time
  - verbs
formation:
  - wordType: still true
    form: hace + time + que + present
    example: Hace dos años que vivo aquí.
  - wordType: the other order
    form: present + desde hace + time
    example: Vivo aquí desde hace dos años.
  - wordType: not since then
    form: hace + time + que + no + present
    example: Hace un mes que no fumo.
  - wordType: question
    form: ¿cuánto tiempo hace que + present?
    example: ¿Cuánto tiempo hace que vives aquí?
detection:
  - - surface: desde
    - surface: hace
  - - surface: hace
    - pos:
        - number
    - pos:
        - noun
    - surface: que
  - - surface: hace
    - surface: un
    - pos:
        - noun
    - surface: que
  - - surface: hace
    - surface: una
    - pos:
        - noun
    - surface: que
  - - surface: tiempo
    - surface: hace
    - surface: que
related:
  - es:grammar:time-ago
  - es:grammar:llevar-gerund
  - es:grammar:desde-hasta
---

In "I have lived here for two years", you still live here. Spanish sees that as the present: **Hace dos años que vivo aquí**. The verb is **vivo**, not a past form.

- Hace una hora que espero. I have been waiting for an hour.
- Trabajo aquí desde hace un mes. I have worked here for a month.
- Hace años que no veo a Luis. I haven't seen Luis in years.

There is no word for "for". Do not say **por dos años** or **para dos años** here.

Look at the verb, because it changes everything:

- **Hace dos años que vivo en Lima**: I came two years ago, and I am still here.
- **Hace dos años que viví en Lima**: I lived there two years ago. Now I don't.

**Desde** alone goes with a date or a moment: **Vivo aquí desde 2020**. **Desde hace** goes with a length of time: **desde hace cinco años**.

In Latin America you will also hear **Vivo aquí hace dos años**.

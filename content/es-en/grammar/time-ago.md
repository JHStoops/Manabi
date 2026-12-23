---
key: es:grammar:time-ago
level: A2
pattern: hace dos años
meaning: ago
themes:
  - past
  - time
formation:
  - wordType: at the end
    form: verb in the past + hace + time
    example: Llegué hace una hora.
  - wordType: at the start
    form: hace + time + verb in the past
    example: Hace una hora llegué.
  - wordType: question
    form: ¿Hace cuánto + verb?
    example: ¿Hace cuánto llegaste?
detection:
  - - surface: hace
    - pos:
        - number
    - pos:
        - noun
  - - surface: hace
    - surface: un
    - pos:
        - noun
  - - surface: hace
    - surface: una
    - pos:
        - noun
  - - surface: hace
    - surface: mucho
    - surface: tiempo
  - - surface: hace
    - surface: cuánto
related:
  - es:grammar:past-time-words
  - es:grammar:preterite-spelling
---

For "two years ago", Spanish says **hace dos años**. In English "ago" comes after the time; **hace** comes before it. The main verb is in the simple past.

- Terminé la escuela hace dos años. I finished school two years ago.
- Hace una semana empezó el curso. The course started a week ago.
- Sofía llamó hace un rato. Sofía called a little while ago.
- Fue hace mucho tiempo. It was a long time ago.

Here **hace** never changes, even with many years: **hace diez años**, never **hacen**.

To ask "how long ago", say **¿Hace cuánto llegaste?** or **¿Cuánto hace que llegaste?**

You know **hace** from the weather too: **hace frío**. A time after it, such as **días** or **años**, tells you that it means "ago".

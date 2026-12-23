---
key: es:grammar:imperfect-celebrations
level: A2
pattern: siempre cenábamos juntos
meaning: telling about family traditions
themes:
  - past
  - time
formation:
  - wordType: every year, then
    form: imperfect
    example: Cada año íbamos al pueblo.
  - wordType: how often
    form: siempre, todos los años, cada Navidad, a veces
    example: todos los años
  - wordType: when it was
    form: en Navidad, el día de…, por la noche
    example: en Navidad
  - wordType: one special year
    form: simple past
    example: Un año no fuimos.
  - wordType: what we usually did
    form: solíamos + infinitive
    example: Solíamos cantar.
detection:
  - - surface: siempre
    - pos:
        - verb
        - imperfect
  - - surface: cada
    - surface: año
    - pos:
        - verb
        - imperfect
  - - surface: años
    - pos:
        - verb
        - imperfect
related:
  - es:grammar:imperfect-habit
  - es:grammar:soler-past
  - es:grammar:preterite-vs-imperfect
  - es:grammar:antes-ahora
---

To tell how your family celebrated, use the imperfect from beginning to end: everything in it happened again and again.

- Todos los años íbamos a la feria. Every year we went to the fair.
- Mi abuela preparaba tamales y los niños ponían la mesa. My grandmother made tamales, and the children set the table.
- A medianoche nos abrazábamos. At midnight we would hug one another.

English hides the habit behind "went", "would go" and "used to go". Spanish has one form for all three.

Change to the simple past when one year was different:

- Un año mi tío trajo un burro. One year my uncle brought a donkey.
- La última vez, llovió. The last time, it rained.

Time words show the way: **siempre, cada año, todos los domingos** for the habit; **un año, una vez, ese día, la última vez** for the event.

Names of holidays take a capital letter: **Navidad, Año Nuevo, Día de Muertos**.

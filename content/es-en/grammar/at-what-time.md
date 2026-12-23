---
key: es:grammar:at-what-time
level: A1
pattern: a las ocho de la mañana
meaning: saying when something happens
themes:
  - time
formation:
  - wordType: question
    form: ¿A qué hora…?
    example: ¿A qué hora llegas?
  - wordType: answer
    form: a la una, a las + number
    example: Llego a las nueve.
  - wordType: part of the day
    form: a las + number + de la mañana
    example: a las seis de la mañana
  - wordType: no exact hour
    form: en la mañana, por la mañana
    example: Trabajo en la mañana.
detection:
  - - surface: a
    - surface: las
    - pos:
        - number
  - - surface: a
    - surface: la
    - surface: una
---

**Son las ocho** tells what time it is now. **A las ocho** tells when something happens: "at eight". Do not leave out **las**.

- ¿A qué hora termina la clase? What time does the class end?
- La tienda abre a las nueve de la mañana. The store opens at nine in the morning.
- Como a la una. I eat at one.

With an exact hour, say **de la mañana**, **de la tarde**, **de la noche**. With no hour, say **en la mañana** or **por la mañana**; both are common.

**Antes de** is "before" and **después de** is "after": **antes de las ocho**, **después de la clase**.

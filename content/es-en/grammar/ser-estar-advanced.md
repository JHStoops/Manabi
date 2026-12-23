---
key: es:grammar:ser-estar-advanced
level: B2
pattern: está muy alto, es alto; ser/estar verde
meaning: ser and estar for shades of meaning
themes:
  - ser and estar
  - adjectives
  - feelings
formation:
  - wordType: how it is, by nature
    form: ser + adjective
    example: Es muy alto.
  - wordType: how it looks, tastes, seems to me now
    form: estar + adjective
    example: ¡Qué alto está!
  - wordType: tastes
    form: estar + bueno, rico, salado
    example: La sopa está rica.
  - wordType: age, marriage, death
    form: ser / estar + joven, viejo, casado; estar muerto, vivo
    example: Está muy joven.
  - wordType: how much today, what date
    form: estar a + price, date, degrees
    example: Estamos a cinco.
  - wordType: acting as; being like that today
    form: estar de + noun; estar + adjective
    example: está de camarero
  - wordType: two meanings
    form: ser / estar + verde, malo, rico, seguro, orgulloso, negro
    example: está negro
detection:
  - - base: estar
      pos:
        - verb
    - pos:
        - adjective
  - - base: estar
      pos:
        - verb
    - surface: de
    - pos:
        - noun
  - - base: estar
      pos:
        - verb
    - surface: a
    - pos:
        - number
related:
  - es:grammar:ser-estar-adjectives
  - es:grammar:ser-de-estar-en
  - es:grammar:estar-passive
---

With **ser**, you put a person or a thing in a class. With **estar**, you tell what you **find** when you look, touch or taste, often compared with what you expected.

- Tu hijo **es** alto. Your son is tall.
- ¡Qué alto **está** tu hijo! How tall your son has got!
- Hoy **estás** muy impulsivo. You're being very impulsive today. (it isn't like you)
- El café **está** frío. (this cup) / El hielo **es** frío. (all ice)

**Changing meaning**

- **es** verde: green / **está** verde: not ripe; not ready yet
- **es** rico: rich / **está** rico: delicious
- **es** malo: bad / **está** malo: ill (Spain); gone bad
- **es** orgulloso: proud, arrogant / **está** orgulloso: proud of something
- **es** seguro: safe / **está** seguro: certain

**Other uses**

- **Está de** camarero este verano. He's working as a waiter for now.
- Las fresas **están a** dos euros. Strawberries are two euros today.

---
key: es:grammar:si-command
level: A2
pattern: si llueve, quédate en casa
meaning: if it happens, do this
themes:
  - conditions
  - commands
formation:
  - wordType: to a friend
    form: si + present, command
    example: Si llueve, quédate.
  - wordType: polite
    form: si + present, usted command
    example: Si tiene frío, cierre la ventana.
  - wordType: do not
    form: si + present, no + negative command
    example: Si nieva, no conduzcas.
  - wordType: result instead
    form: si + present, present or future
    example: Si llueve, no iré.
detection:
  - - surface: si
    - pos:
        - verb
        - imperative
  - - surface: si
    - surface: no
    - pos:
        - verb
        - imperative
related:
  - es:grammar:si-present
  - es:grammar:si-present-future
  - es:grammar:commands-tu
  - es:grammar:commands-negative
---

A warning, a rule or some advice often has this shape: **if** something happens, **do** this.

- Si oyes la alarma, sal del edificio. If you hear the alarm, leave the building.
- Si hay hielo en la carretera, no conduzcas. If there is ice on the road, don't drive.
- Si necesita ayuda, llame a este número. If you need help, call this number.

After **si**, use the present, even for tomorrow: **Si llueve mañana, quédate en casa**. The future never goes right after this **si**.

You can turn it around, with no comma: **Quédate en casa si llueve**.

**Si** with no accent is "if"; **sí** is "yes".

Two useful openings: **Si puedes, …** and **Si quieres, …** They make a command softer: **Si puedes, ven temprano**, "Come early if you can".

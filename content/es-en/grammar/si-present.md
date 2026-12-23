---
key: es:grammar:si-present
level: A1
pattern: si tengo tiempo, …
meaning: if
themes:
  - conditions
  - connecting
formation:
  - wordType: first
    form: si + present, main part
    example: Si llueve, no salgo.
  - wordType: second
    form: main part + si + present
    example: No salgo si llueve.
  - wordType: not
    form: si no + verb
    example: Si no llueve, salgo.
  - wordType: whether
    form: no sé si + verb
    example: No sé si viene.
detection:
  - - surface: si
    - pos:
        - verb
        - present
  - - surface: si
    - surface: no
    - pos:
        - verb
        - present
related:
  - es:grammar:cuando-clause
---

**Si** with no accent is "if". **Sí** with an accent is "yes". They sound the same.

After **si**, use the present. The other part can have the present, **poder** or **ir a**:

- Si tengo tiempo, leo un poco. If I have time, I read a little.
- Si quieres, puedes venir. If you want, you can come.
- Si no estudias, no vas a mejorar. If you don't study, you are not going to improve.

As with **cuando**, either part can come first. Put a comma when **si** comes first: **Si llueve, no salgo** or **No salgo si llueve**.

**Si** is for something that may or may not happen. **Cuando** is for something that does happen: **Si llueve** (maybe it will rain), **Cuando llueve** (each time it rains).

**Si** also means "if" in the sense of "whether": **No sé si está en casa**, "I don't know if she is at home".

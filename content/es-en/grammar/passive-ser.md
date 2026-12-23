---
key: es:grammar:passive-ser
level: B1
pattern: fue rescatado por
meaning: the passive with ser
themes:
  - past
  - style
  - verbs
formation:
  - wordType: was + done
    form: ser + participle
    example: fue rescatado
  - wordType: agreement
    form: -o, -a, -os, -as
    example: fueron rescatadas
  - wordType: by
    form: por
    example: por un veterinario
  - wordType: other tenses
    form: es, será, ha sido + participle
    example: será premiada
  - wordType: in conversation, rather
    form: se + verb, or they
    example: Se rescató, lo rescataron
detection:
  - - base: ser
      pos:
        - verb
    - pos:
        - verb
        - participle
    - surface: por
  - - base: ser
      pos:
        - verb
    - pos:
        - verb
        - participle
related:
  - es:grammar:passive-ser-past
  - es:grammar:passive-se
  - es:grammar:participle-adjective
---

You met **fue construido por** in A2. Here is the whole picture.

**Ser** + participle tells what is done **to** somebody or something, and **por** tells by whom:

- La ballena fue rescatada por unos pescadores. The whale was rescued by some fishermen.
- Los lobos han sido protegidos por la ley. Wolves have been protected by law.

The participle agrees: **la foca fue rescatad**a**, los osos fueron rescatad**os**.

Spanish uses this much **less** than English. It belongs to the news and to history. In conversation, say who did it, or use **they** or **se**:

- Unos pescadores rescataron a la ballena.
- Rescataron a la ballena.

It is impossible for the person who **receives** something: "I was given a dog" is **Me dieron un perro**, never **Fui dado un perro**.

And do not mix up **fue** and **estaba**: **La jaula fue abierta** (somebody opened it), **La jaula estaba abierta** (it was open).

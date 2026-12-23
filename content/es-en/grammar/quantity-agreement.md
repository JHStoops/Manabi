---
key: es:grammar:quantity-agreement
level: B2
pattern: la mayoría de, el resto de
meaning: most of, the rest of
themes:
  - numbers
  - verbs
  - style
formation:
  - wordType: most of
    form: la mayoría de, la mayor parte de + plural
    example: la mayoría de los bancos
  - wordType: the rest, half, a third
    form: el resto de, la mitad de, un tercio de
    example: el resto de la gente
  - wordType: 'verb: both are right'
    form: singular or plural
    example: La mayoría vive / viven aquí.
  - wordType: percent
    form: el / un + number + por ciento de
    example: El 20 % de los clientes…
  - wordType: a series of, plenty of
    form: una serie de, gran cantidad de, un montón de
    example: un montón de cosas
  - wordType: 'many a, more than one: singular'
    form: más de un + singular
    example: Más de uno lo sabe.
detection:
  - - surface: la
    - surface: mayoría
    - surface: de
  - - surface: el
    - surface: resto
    - surface: de
  - - surface: la
    - surface: mitad
    - surface: de
  - - surface: la
    - surface: mayor
    - surface: parte
related:
  - es:grammar:fractions-percent
  - es:grammar:ambos-cada-todos
  - es:grammar:negative-words-advanced
---

**La mayoría de los clientes…** pays or pay?

Grammar looks at **la mayoría**, and says singular. The mind looks at **los clientes**, and says plural. Spanish accepts both when the plural noun is there:

- La mayoría de los clientes **paga / pagan** con tarjeta.

With **ser** or **estar** and an adjective, the plural is the natural one: **La mayoría de las cuentas están vacías**.

If nothing follows, choose the singular: **La mayoría paga con tarjeta**.

The same goes for **el resto de, la mitad de, un tercio de, el 20 % de**.

If the noun is singular, there is only one choice: **La mayor parte del dinero se perdió**.

"Most people" is **la mayoría de la gente**, or **casi todo el mundo**. Not **más gente**, which is "more people".

Three odd ones:

- **Más de un** cliente se **quejó**. More than one customer complained. (singular!)
- **Un montón de** cosas **pasan**. A lot of things happen.
- **La mitad de nosotros estamos** arruinados. Half of us are ruined.

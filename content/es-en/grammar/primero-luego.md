---
key: es:grammar:primero-luego
level: A2
pattern: primero, luego, al final
meaning: telling things in order
themes:
  - past
  - connecting
  - time
formation:
  - wordType: to start
    form: primero
    example: Primero pedimos la sopa.
  - wordType: next
    form: luego, después, entonces
    example: Luego comimos pescado.
  - wordType: after something
    form: después de + noun or infinitive
    example: Después de cenar, salimos.
  - wordType: to finish
    form: al final, finalmente
    example: Al final pagó Ana.
detection:
  - - surface: al
    - surface: final
  - - surface: primero
    - pos:
        - verb
        - preterite
  - - surface: luego
    - pos:
        - verb
        - preterite
  - - surface: después
    - pos:
        - verb
        - preterite
related:
  - es:grammar:antes-despues-de
  - es:grammar:preterite-regular
---

These words put the steps of a story in order. The verbs stay in the simple past, one after the other.

- Primero pedimos los aperitivos. First we ordered the appetizers.
- Luego el mesero trajo el pescado. Then the waiter brought the fish.
- Después tomamos un café. After that we had a coffee.
- Al final pagó mi hermana. In the end, my sister paid.

**Luego** and **después** mean the same here. **Entonces** is also "then", but often it means "so": **Llovió; entonces nos quedamos en casa**.

Before a verb or a noun, "after" is **después de**: **después de comer, después de la cena**.

This **primero** never gets shorter. **Primer** is only for a noun: **el primer plato**, but **primero comimos**.

**Al final** is "in the end". Do not say **en el final**.

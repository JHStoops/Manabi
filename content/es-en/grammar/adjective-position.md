---
key: es:grammar:adjective-position
level: A1
pattern: un gran libro, un libro grande
meaning: before or after the noun
themes:
  - adjectives
formation:
  - wordType: usual place
    form: noun + adjective
    example: un pantalón corto
  - wordType: order and quantity
    form: mucho, otro, primero… + noun
    example: otra manera, mucha ropa
  - wordType: shorter before a masculine noun
    form: buen, mal, primer
    example: un buen precio, el primer día
  - wordType: great
    form: gran + noun
    example: un gran cantante, una gran idea
  - wordType: big
    form: noun + grande
    example: un bolsillo grande
detection:
  - - surface: gran
    - pos:
        - noun
  - - surface: buen
    - pos:
        - noun
  - - surface: mal
    - pos:
        - noun
  - - surface: primer
    - pos:
        - noun
related:
  - es:grammar:adjective-agreement
---

Most adjectives come after the noun: **un pantalón corto**, "short pants". Words that count or point come before it, as in English: **mucho, poco, otro, primero, último, próximo**.

**Bueno** and **malo** can go on either side. Before a masculine noun they lose the **-o**: **un buen material** or **un material bueno**. **Primero** does the same: **el primer día**.

**Grande** becomes **gran** before any singular noun, masculine or feminine, and then it means "great": **una gran cantante** is a great singer. **Una casa grande** is a big house.

- Es un gran actor. He is a great actor.
- Es un hombre grande. He is a big man.
- Es mi viejo amigo Pablo. He is my old friend Pablo. (I have known him for years.)
- Tengo un amigo muy viejo. I have a very old friend. (He is ninety.)

In the plural it is always **grandes**: **grandes ideas**.

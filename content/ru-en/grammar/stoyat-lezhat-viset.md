---
key: ru:grammar:stoyat-lezhat-viset
level: A2
pattern: сто́ит, лежи́т, виси́т
meaning: stand, lie, hang
themes:
  - verbs
  - places
formation:
  - wordType: on its base
    form: стоя́ть
    example: Стол стои́т у окна́.
  - wordType: flat
    form: лежа́ть
    example: Ковёр лежи́т на полу́.
  - wordType: from above or on a wall
    form: висе́ть
    example: Зе́ркало виси́т на стене́.
  - wordType: where?
    form: на стене́, в углу́
    example: Ла́мпа стои́т в углу́.
detection:
  - - base: висеть
      pos:
        - verb
  - - base: стоять
      pos:
        - verb
    - pos:
        - preposition
  - - base: лежать
      pos:
        - verb
    - pos:
        - preposition
---

English says that things "are" somewhere. Russian prefers to say how they are there.

- **сто́ит**: it stands on its base or legs: a table, a chair, a lamp, a cup, a car.
- **лежи́т**: it lies flat: a book, a rug, a letter, keys.
- **виси́т**: it hangs: a mirror, a picture, a curtain, a coat.

- Зе́ркало виси́т в прихо́жей. The mirror is in the hallway.
- Телеви́зор стои́т в гости́ной. The TV is in the living room.

**Висе́ть** goes like сиде́ть: **я вишу́, он виси́т, они́ вися́т**.

In some short nouns "in" and "on" take a stressed **-у**: **в углу́** (in the corner), **на полу́** (on the floor), **в шкафу́**. **У́гол** drops its о: **угла́, в углу́**.

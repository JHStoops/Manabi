---
key: es:grammar:adjective-position-change
level: A2
pattern: un viejo amigo, un amigo viejo
meaning: adjectives that change their meaning
themes:
  - adjectives
  - style
formation:
  - wordType: viejo
    form: un viejo amigo (for many years) / un amigo viejo (old)
    example: un viejo amigo
  - wordType: grande
    form: una gran ciudad (great) / una ciudad grande (big)
    example: un gran hombre
  - wordType: pobre
    form: el pobre hombre (unlucky) / un hombre pobre (no money)
    example: ¡Pobre niño!
  - wordType: nuevo
    form: mi nuevo carro (another) / un carro nuevo (just made)
    example: mi nueva casa
  - wordType: único
    form: el único problema (only) / un problema único (unique)
    example: la única opción
  - wordType: mismo
    form: el mismo día (same) / ese día mismo (that very)
    example: el mismo día
detection:
  - - surface: gran
    - pos:
        - noun
  - - surface: pobre
    - pos:
        - noun
  - - surface: viejo
    - surface: amigo
  - - surface: vieja
    - surface: amiga
  - - surface: única
    - pos:
        - noun
  - - surface: único
    - pos:
        - noun
related:
  - es:grammar:adjective-position
  - es:grammar:superlative
  - es:grammar:adjective-agreement
---

Most adjectives go **after** the noun and tell you which one it is. A few can also go **before**, and then they mean something else. After the noun, they say a plain fact; before it, they say what you feel or how you see it.

- Es un viejo amigo. He's an old friend. (I've known him for years)
- Es un amigo viejo. He's a friend who is old.
- Fue una gran mujer. She was a great woman.
- Es una mujer grande. She's a big woman.
- ¡Pobre gato! Poor cat!
- Son familias pobres. They are poor families.

**Grande** becomes **gran** before any singular noun: **un gran día, una gran idea**. The plural is **grandes**.

**Único** before is "only": **mi única hija**, "my only daughter". After, it is "unique": **una obra única**.

If you are not sure, put the adjective after the noun.

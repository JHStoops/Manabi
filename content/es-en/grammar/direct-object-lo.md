---
key: es:grammar:direct-object-lo
level: A1
pattern: lo, la, los, las
meaning: it, them
themes:
  - pronouns
formation:
  - wordType: him, it (el libro)
    form: lo
    example: Lo leo.
  - wordType: her, it (la carta)
    form: la
    example: La escribo.
  - wordType: them (los libros)
    form: los
    example: Los leo.
  - wordType: them (las cartas)
    form: las
    example: Las escribo.
  - wordType: not
    form: no + lo, la, los, las + verb
    example: No lo quiero.
detection:
  - - surface: lo
    - pos:
        - verb
        - present
  - - surface: la
    - pos:
        - verb
        - present
  - - surface: los
    - pos:
        - verb
        - present
  - - surface: las
    - pos:
        - verb
        - present
---

When you both know what you are talking about, you do not repeat the noun. English says "it" or "them"; Spanish says **lo, la, los** or **las**, to match the noun: **el uniforme**, **lo**; **la camiseta**, **la**.

The big difference is the place: the small word goes right **before** the verb.

- ¿Tienes el libro? Sí, lo tengo. Do you have the book? Yes, I have it.
- ¿Compras las zapatillas? No, no las compro. Are you buying the sneakers? No, I am not buying them.
- Esta chaqueta es linda. La quiero. This jacket is cute. I want it.

**No** goes before the small word: **No lo veo**, "I don't see it".

They are used for people too: **La conozco**, "I know her"; **Los conozco**, "I know them". With someone you call **usted**, **lo** and **la** also mean "you".

Remember that "it" at the start of a sentence has no word in Spanish: **Es largo**, "It is long".

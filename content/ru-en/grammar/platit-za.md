---
key: ru:grammar:platit-za
level: A2
pattern: плати́ть за биле́т
meaning: pay for something
themes:
  - verbs
  - prepositions
  - cases
formation:
  - wordType: pay for
    form: плати́ть, заплати́ть за + accusative
    example: Я заплачу́ за биле́т.
  - wordType: spend on
    form: тра́тить, потра́тить на + accusative
    example: Он тра́тит де́ньги на кни́ги.
  - wordType: cost
    form: сто́ить + accusative
    example: Биле́т сто́ит сто рубле́й.
  - wordType: sell to
    form: прода́ть + dative
    example: Он про́дал маши́ну сосе́ду.
detection:
  - - base: платить
      pos:
        - verb
    - base: за
  - - base: заплатить
      pos:
        - verb
    - base: за
  - - base: тратить
      pos:
        - verb
    - base: на
  - - base: потратить
      pos:
        - verb
    - base: на
---

Each money verb has its own preposition, always with the accusative.

- **плати́ть, заплати́ть за** что: to pay for something. **Кто запла́тит за обе́д?**
- **тра́тить, потра́тить на** что: to spend on something. **Она́ тра́тит мно́го де́нег на оде́жду.**
- **купи́ть за** + price: **Я купи́л э́ту кни́гу за две́сти рубле́й.** I bought this book for 200 rubles.

The person who gets the money or the thing is in the dative: **Он заплати́л официа́нту. Он про́дал маши́ну сосе́ду.**

**Продава́ть, прода́ть** (to sell): **продаю́, продаёшь; прода́м, прода́шь, прода́ст, продади́м, продади́те, продаду́т**, like **дать**.

"Thank you for" is the same **за**: **Спаси́бо за пода́рок!**

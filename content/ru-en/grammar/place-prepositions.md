---
key: ru:grammar:place-prepositions
level: A1
pattern: под столо́м, ме́жду дома́ми
meaning: under, over, between, behind
themes:
  - prepositions
  - cases
formation:
  - wordType: under, over
    form: под, над + instrumental
    example: под столо́м, над до́мом
  - wordType: in front of, behind
    form: пе́ред, за + instrumental
    example: пе́ред шко́лой, за до́мом
  - wordType: between
    form: ме́жду + instrumental
    example: ме́жду до́мом и па́рком
  - wordType: going there
    form: под, за + accusative
    example: Положи́ су́мку под стол.
detection:
  - - base: под
    - pos:
        - noun
        - instrumental
  - - base: над
    - pos:
        - noun
        - instrumental
  - - base: перед
    - pos:
        - noun
        - instrumental
  - - base: за
    - pos:
        - noun
        - instrumental
  - - base: между
    - pos:
        - noun
        - instrumental
---

These five prepositions tell where a thing is, and take the instrumental:

- **под** столо́м: under the table
- **над** столо́м: above the table
- **пе́ред** до́мом: in front of the house
- **за** до́мом: behind the house
- **ме́жду** окно́м и две́рью: between the window and the door

**Пе́ред** also means "just before" in time: **пе́ред обе́дом**, before lunch.

**За столо́м** is "at the table": **Мы сиди́м за столо́м.**

When something moves there, **под** and **за** take the accusative, as **в** and **на** do: **Ко́шка лежи́т под столо́м. Ко́шка побежа́ла под стол.**

**Дру́жба ме́жду наро́дами** is "friendship between peoples".

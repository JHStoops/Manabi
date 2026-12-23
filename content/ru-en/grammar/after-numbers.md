---
key: ru:grammar:after-numbers
level: A1
pattern: два рубля́, пять рубле́й
meaning: nouns after numbers
themes:
  - numbers
  - cases
formation:
  - wordType: 1, 21, 31 …
    form: dictionary form
    example: оди́н рубль, два́дцать одна́ копе́йка
  - wordType: 2 to 4, 22 to 24 …
    form: genitive singular
    example: два рубля́, три копе́йки
  - wordType: 5 to 20, 25 to 30 …
    form: genitive plural
    example: пять рубле́й, де́сять копе́ек
  - wordType: how much?
    form: ско́лько сто́ит, сто́ят
    example: Ско́лько сто́ит э́та ша́пка?
detection:
  - - pos:
        - number
    - base: рубль
  - - pos:
        - number
    - base: копейка
  - - pos:
        - number
    - base: доллар
---

The **last word** of a number decides the form of the noun.

- 1: **оди́н рубль, два́дцать оди́н рубль**
- 2, 3, 4: **два рубля́, три́дцать три рубля́**
- all others: **пять рубле́й, двена́дцать рубле́й, сто рубле́й**

11 to 14 belong to the last group: **оди́ннадцать рубле́й**.

Ask a price with **Ско́лько сто́ит…?** for one thing and **Ско́лько сто́ят…?** for several: **Ско́лько сто́ит э́та руба́шка? Ско́лько сто́ят э́ти ту́фли?**

- Она́ сто́ит две ты́сячи рубле́й. It costs two thousand rubles.

**Е́вро** never changes: **пять е́вро**. **До́ллар**: **два до́ллара, пять до́лларов**.

**Дорого́й** (expensive) and **дешёвый** (cheap) are adjectives. **Э́то до́рого** and **Э́то дёшево** say that a price is high or low.

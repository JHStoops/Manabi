---
key: ru:grammar:how-many-years
level: A1
pattern: год, два го́да, пять лет
meaning: 'years: год and лет'
themes:
  - numbers
  - cases
formation:
  - wordType: 1, 21 …
    form: год
    example: оди́н год
  - wordType: 2 to 4
    form: года́
    example: три го́да
  - wordType: 5 to 20 …
    form: лет
    example: пять лет
  - wordType: months
    form: ме́сяц, ме́сяца, ме́сяцев
    example: шесть ме́сяцев
detection:
  - - pos:
        - number
    - base: год
  - - base: много
    - base: год
  - - base: сколько
    - base: год
---

**Год** follows the rule of all counted nouns, but after 5 and up it uses another word: **лет**, which comes from **ле́то**, summer.

- оди́н год, два́дцать оди́н год
- два го́да, три го́да, четы́ре го́да
- пять лет, двена́дцать лет, мно́го лет

- Я живу́ здесь три го́да. I have lived here for three years.
- Ско́лько лет вы рабо́таете? How many years have you been working?

Russian uses the present for something that still goes on: **Я живу́ здесь пять лет** is "I have lived here for five years". No word for "for" is needed.

**Ме́сяц** is regular: **два ме́сяца, пять ме́сяцев**. **Полго́да** is half a year.

---
key: ru:grammar:telling-time
level: A1
pattern: три часа́, пять часо́в
meaning: what time it is
themes:
  - time
  - numbers
formation:
  - wordType: '1'
    form: час
    example: Сейча́с час.
  - wordType: 2, 3, 4
    form: часа́
    example: Сейча́с три часа́.
  - wordType: 5 to 20
    form: часо́в
    example: Сейча́с семь часо́в.
  - wordType: minutes
    form: мину́та, мину́ты, мину́т
    example: де́сять мину́т
detection:
  - - pos:
        - number
    - base: час
  - - pos:
        - number
    - base: минута
---

**Ско́лько вре́мени?** or **Кото́рый час?** asks for the time. Answer with a number and the right form of **час**:

- 1: **час** (no number is needed)
- 2, 3, 4: **два часа́, три часа́, четы́ре часа́**
- 5 to 20: **пять часо́в, двена́дцать часо́в**

The minutes simply follow: **три часа́ два́дцать мину́т**, or just **три два́дцать**.

- Сейча́с уже́ де́сять часо́в. It is already ten o'clock.

All counted nouns work like this: one form after 1, one after 2 to 4, and one from 5 up: **одна́ мину́та, две мину́ты, пять мину́т**.

Tell the part of the day with **у́тра** (morning), **дня** (afternoon), **ве́чера** (evening) and **но́чи** (night): **семь часо́в ве́чера**.

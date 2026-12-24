---
key: ru:grammar:half-past
level: A2
pattern: полови́на шесто́го
meaning: half past five
themes:
  - time
  - numbers
  - cases
formation:
  - wordType: half past
    form: полови́на + ordinal, genitive
    example: полови́на шесто́го
  - wordType: the short way
    form: пол- + ordinal
    example: полшесто́го
  - wordType: at half past
    form: в полови́не + ordinal, genitive
    example: в полови́не шесто́го
  - wordType: ten past five
    form: де́сять мину́т + ordinal, genitive
    example: де́сять мину́т шесто́го
detection:
  - - base: половина
    - pos:
        - genitive
---

Russian looks at the hour that is running. Half past five is "half of the **sixth**" hour:

- 5:30: **полови́на шесто́го**
- 1:30: **полови́на второ́го**
- 12:30: **полови́на пе́рвого**

"At half past" is **в полови́не**: **Фильм начина́ется в полови́не восьмо́го.** (7:30)

Minutes after the hour do the same: 5:10 is **де́сять мину́т шесто́го**, ten minutes of the sixth.

Minutes before the hour use **без** + genitive: 5:50 is **без десяти́ шесть**, six without ten.

In stations and offices you simply read the clock: **семь три́дцать**. So you can always answer **Кото́рый час?** (What time is it?), but you have to understand the other way.

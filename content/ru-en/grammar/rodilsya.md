---
key: ru:grammar:rodilsya
level: A1
pattern: я роди́лся в Москве́
meaning: birth, death and dates
themes:
  - verbs
  - past
  - time
formation:
  - wordType: be born
    form: роди́лся, родила́сь, родили́сь
    example: Она́ родила́сь в Ита́лии.
  - wordType: die
    form: у́мер, умерла́, у́мерли
    example: Он у́мер в про́шлом году́.
  - wordType: the date
    form: -ое + genitive
    example: пя́тое ма́я
  - wordType: on a date
    form: -ого
    example: пя́того ма́я
  - wordType: the place, the date
    form: ме́сто рожде́ния, да́та рожде́ния
    example: Да́та рожде́ния?
detection:
  - - base: родиться
      pos:
        - verb
  - - base: умереть
      pos:
        - verb
---

**Роди́ться** (to be born) is an active verb in Russian, always perfective here:

- Я роди́лся в Москве́. I was born in Moscow. (a man)
- Она́ родила́сь в январе́. She was born in January.

Its opposite is **умере́ть**: **у́мер, умерла́, у́мерли**.

A date uses "first, second, third" in the neuter, and the month in the genitive: **пе́рвое ма́я** (the first of May). "On" a date is the genitive **-ого**: **пе́рвого ма́я, второ́го января́, тре́тьего ию́ня**.

- Мой день рожде́ния второ́го ию́ня. My birthday is on June 2.

A form asks for **да́та рожде́ния** (date of birth) and **ме́сто рожде́ния** (place of birth). A date written in digits begins with the day: 02.06.2001 is June 2.

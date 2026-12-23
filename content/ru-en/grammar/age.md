---
key: ru:grammar:age
level: A1
pattern: мне два́дцать лет
meaning: how old someone is
themes:
  - numbers
  - cases
formation:
  - wordType: the person
    form: dative
    example: мне, тебе́, Ива́ну, мое́й сестре́
  - wordType: the years
    form: год, года́, лет
    example: два́дцать оди́н год, три го́да, со́рок лет
  - wordType: the question
    form: Ско́лько … лет?
    example: Ско́лько тебе́ лет?
  - wordType: the past
    form: бы́ло
    example: Мне бы́ло пять лет.
detection:
  - - pos:
        - dative
    - pos:
        - number
    - base: год
---

For age, too, the person is in the dative. Literally: "To me are twenty years."

- Ско́лько вам лет? How old are you?
- Мне два́дцать пять лет. I am twenty-five.
- Мое́й до́чери три го́да. My daughter is three.

**Год, года́, лет** follow the number, as always.

In the past add **бы́ло**: **Тогда́ ему́ бы́ло де́сять лет.** He was ten then.

**Во́зраст** is the word "age" itself. **Пожило́й** is a polite word for an old person: say **пожило́й челове́к**, not ста́рый.

**Са́мый** before an adjective makes "the most": **са́мая краси́вая фотогра́фия**. More about it soon.

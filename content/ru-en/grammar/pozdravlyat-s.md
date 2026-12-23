---
key: ru:grammar:pozdravlyat-s
level: A2
pattern: С Но́вым го́дом!
meaning: good wishes
themes:
  - cases
  - politeness
formation:
  - wordType: congratulate
    form: поздравля́ть, поздра́вить + accusative + с + instrumental
    example: Поздравля́ю тебя́ с пра́здником!
  - wordType: wish
    form: жела́ть, пожела́ть + dative + genitive
    example: Жела́ю вам сча́стья!
  - wordType: the short greeting
    form: С + instrumental!
    example: С Но́вым го́дом!
  - wordType: when, on a holiday
    form: на Рождество́, на Па́сху
    example: пода́рки на Рождество́
detection:
  - - base: поздравлять
    - base: с
  - - base: поздравить
    - base: с
  - - base: желать
    - pos:
        - genitive
  - - base: с
    - base: праздник
---

A Russian greeting is a sentence with its beginning cut off: **(Поздравля́ю тебя́) с пра́здником!**

- **поздравля́ть, поздра́вить** + accusative + **с** + instrumental: **Мы поздра́вили ма́му с пра́здником.**
- **жела́ть, пожела́ть** + dative + genitive: **Жела́ю вам сча́стья и здоро́вья!** I wish you happiness and health!

So the greetings stand in the instrumental, the wishes in the genitive:

- **С Но́вым го́дом!** Happy New Year!
- **С Рождество́м! С днём рожде́ния!** Merry Christmas! Happy birthday!
- **Сча́стья! Любви́! Хоро́шего дня!** (We wish you) happiness, love, a good day!

The answer is **И вас с пра́здником!** The same to you!

"For Christmas, for the New Year" is **на** + accusative: **пода́рок на Но́вый год**.

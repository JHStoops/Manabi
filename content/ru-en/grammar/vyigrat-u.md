---
key: ru:grammar:vyigrat-u
level: B1
pattern: вы́играть у кома́нды
meaning: win against, lose to
themes:
  - verbs
  - prepositions
  - cases
formation:
  - wordType: win against
    form: вы́играть у + genitive
    example: вы́играть у Испа́нии
  - wordType: lose to
    form: проигра́ть + dative
    example: проигра́ть Испа́нии
  - wordType: beat
    form: победи́ть + accusative
    example: победи́ть чемпио́на
  - wordType: score, draw
    form: со счётом 2:1; вничью́
    example: сыгра́ть вничью́
detection:
  - - base: выиграть
      pos:
        - verb
  - - base: проиграть
      pos:
        - verb
  - - base: победить
      pos:
        - verb
  - - base: выигрывать
      pos:
        - verb
---

Three verbs, three cases:

- **вы́играть у** + genitive: Мы **вы́играли у Испа́нии**. We won against Spain.
- **проигра́ть** + dative: Мы **проигра́ли Испа́нии**. We lost to Spain.
- **победи́ть** + accusative: Мы **победи́ли Испа́нию**. We beat Spain.

What you win stands in the **accusative**: **вы́играть матч, вы́играть де́ньги**. To win _at_ something: **победи́ть в** + prepositional.

With no winner: **Матч зако́нчился вничью́.** The match ended in a draw. **Мы сыгра́ли вничью́.**

Playing a sport: **игра́ть в** + accusative: **игра́ть в гольф, в хокке́й**.

The imperfectives: **выи́грывать, прои́грывать, побежда́ть**. **Победи́ть** has no "I" form in the future; say **я вы́играю**.

A fan is **боле́льщик**: **боле́ть за** + accusative is to support a team: **За кого́ ты боле́ешь?**

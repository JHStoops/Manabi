---
key: ru:grammar:kak-soobshchaet
level: B2
pattern: по слова́м, по да́нным
meaning: according to sources
themes:
  - sentences
  - phrases
  - cases
formation:
  - wordType: as … reports
    form: как сообща́ет + nominative
    example: как сообща́ет газе́та
  - wordType: according to
    form: по слова́м, по да́нным + genitive
    example: по да́нным поли́ции
  - wordType: it is reported that
    form: сообща́ется, что + clause
    example: Сообща́ется, что дорога́ закры́та.
  - wordType: allegedly
    form: я́кобы
    example: Он я́кобы ничего́ не знал.
detection:
  - - base: сообщать
      pos:
        - verb
  - - base: по
    - base: данные
  - - base: по
    - base: слово
---

A journalist always names the source:

- **как сообща́ет газе́та** as the newspaper reports
- **по да́нным поли́ции** according to police data
- **по слова́м мини́стра** in the words of the minister
- **сообща́ется, что** … it is reported that …

All of these are cut off by commas: **По слова́м свиде́теля, маши́на была́ чёрная.**

**Я́кобы** casts doubt: **Он я́кобы ничего́ не ви́дел.** He supposedly saw nothing.

In the newsroom:

- **брать, взять интервью́ у** + genitive: to interview: **взять интервью́ у актёра**
- **освеща́ть** + accusative: cover: **освеща́ть собы́тия**
- **подписа́ться на** + accusative: subscribe to
- **в прямо́м эфи́ре** live on air

**Реце́нзия на** + accusative is a review of a book or film; **обзо́р** a survey of many. **Реда́кция** is the editorial office.

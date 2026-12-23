---
key: ru:grammar:cherez-posle
level: A1
pattern: че́рез час, по́сле уро́ка
meaning: in an hour, after the lesson
themes:
  - time
  - prepositions
formation:
  - wordType: in … from now
    form: че́рез + accusative
    example: че́рез час, че́рез неде́лю
  - wordType: after
    form: по́сле + genitive
    example: по́сле уро́ка, по́сле рабо́ты
  - wordType: before, until
    form: до + genitive
    example: до обе́да, до свида́ния
  - wordType: next …
    form: в, на + prepositional
    example: на сле́дующей неде́ле, в сле́дующем году́
detection:
  - - base: через
    - pos:
        - noun
  - - base: после
    - pos:
        - noun
        - genitive
  - - base: до
    - pos:
        - noun
        - genitive
---

**Че́рез** with a length of time says how long from now: **че́рез час** (in an hour), **че́рез два дня** (in two days), **че́рез неде́лю** (in a week).

- Фильм начнётся че́рез де́сять мину́т. The movie will begin in ten minutes.

**По́сле** (after) and **до** (before, until) take the genitive:

- По́сле рабо́ты мы идём в кафе́. After work we're going to a café.
- Он бу́дет до́ма до обе́да. He'll be at home until lunch.

**До свида́ния** is literally "until the meeting", and people also say **до за́втра** (see you tomorrow) and **до понеде́льника** (see you Monday).

**Че́рез** also means "across": **че́рез у́лицу**.

Verbs with **по-** often mean "for a while": **поспа́ть, погуля́ть, посиде́ть, порабо́тать, пожи́ть**.

---
key: ru:grammar:imperative-aspect
level: B1
pattern: успоко́йся, не беспоко́йся
meaning: 'commands: once, and with не'
themes:
  - verbs
  - aspect
formation:
  - wordType: do it once
    form: perfective
    example: Успоко́йся! Извини́те!
  - wordType: with не
    form: imperfective
    example: Не беспоко́йся! Не обижа́йся!
  - wordType: come on, go ahead
    form: imperfective
    example: Сади́тесь! Расска́зывай!
  - wordType: warning
    form: не + perfective
    example: Не упади́! Не забу́дь!
detection:
  - - base: успокоиться
      pos:
        - verb
        - imperative
  - - base: не
    - pos:
        - verb
        - imperative
        - imperfective
---

Which aspect in a command?

**1. One action, a result: perfective.** **Закро́й окно́! Успоко́йся! Извини́те!**

**2. With не: imperfective.** **Не закрыва́й окно́! Не беспоко́йся! Не серди́тесь!**

**3. An invitation, "go ahead": imperfective.** **Заходи́те, сади́тесь!** Come in, sit down! **Расска́зывай!** Go on, tell me!

**4. A warning about an accident: не + perfective.** **Не упади́!** Mind you don't fall! **Не забу́дь ключи́!** Don't forget the keys!

So the same verb in four moods: **Скажи́! Не говори́! Говори́! Не скажи́!** (Mind you don't tell!)

To make it softer: **пожа́луйста**, or the "ли" question: **Не могли́ бы вы подожда́ть?**

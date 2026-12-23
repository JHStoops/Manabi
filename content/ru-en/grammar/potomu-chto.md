---
key: ru:grammar:potomu-chto
level: A1
pattern: потому́ что, поэ́тому
meaning: because, that is why
themes:
  - conjunctions
  - questions
formation:
  - wordType: why?
    form: почему́?
    example: Почему́ ты не спишь?
  - wordType: because
    form: потому́ что
    example: Я не сплю, потому́ что жа́рко.
  - wordType: so
    form: поэ́тому
    example: Жа́рко, поэ́тому я не сплю.
detection:
  - - base: почему
  - - base: потому
  - - base: поэтому
---

**Почему́?** asks for the reason, and the answer begins with **потому́ что**. A comma always stands before it.

- Почему́ ты не ел? Why didn't you eat?
- Потому́ что я не голо́дный. Because I'm not hungry.
  **Поэ́тому** (so, that is why) turns the sentence around: first the reason, then the result.
- Идёт дождь, поэ́тому мы до́ма. It's raining, so we're at home.
- Мы до́ма, потому́ что идёт дождь. We're at home because it's raining.
  **Почему́** looks back to the cause; **заче́м** looks forward to the aim: **Почему́ ты у́чишь ру́сский язы́к? Потому́ что мне нра́вится. Заче́м? Я хочу́ жить в Росси́и.**

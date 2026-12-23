---
key: ru:grammar:chto-sluchilos
level: A2
pattern: Что случи́лось?
meaning: asking what happened
themes:
  - verbs
  - questions
formation:
  - wordType: what happened?
    form: Что случи́лось? Что произошло́?
    example: Что случи́лось с ним?
  - wordType: happen, habit
    form: случа́ться, происходи́ть
    example: Э́то ча́сто случа́ется.
  - wordType: to somebody
    form: с + instrumental
    example: Что с ней случи́лось?
  - wordType: hear, learn
    form: узна́ть, узнава́ть о + prepositional
    example: Как вы узна́ли об э́том?
detection:
  - - base: случиться
      pos:
        - verb
  - - base: произойти
      pos:
        - verb
  - - base: происходить
      pos:
        - verb
  - - base: случаться
      pos:
        - verb
---

Two verbs ask for news:

- **Что случи́лось?** What happened? What's wrong? (everyday)
- **Что произошло́?** What happened? (a bit more formal, in the news)

The verb is neuter past, because **что** is neuter. With a noun it agrees: **Произошла́ ава́рия. Произошёл интере́сный слу́чай.**

The person it happened to stands in the instrumental after **с**: **Что с тобо́й? Что случи́лось с А́нной?**

For what goes on or happens often: **Что здесь происхо́дит?** What is going on here? **Э́то ча́сто случа́ется.** That often happens.

**Произойти́** goes like идти́: **произошёл, произошла́, произошло́, произошли́**.

**Узна́ть** is to find out: **Мы узна́ли но́вость по ра́дио.** We heard the news on the radio.

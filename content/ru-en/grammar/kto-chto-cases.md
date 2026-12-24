---
key: ru:grammar:kto-chto-cases
level: A2
pattern: кого́, кому́, кем, о ком
meaning: who and what in all the cases
themes:
  - pronouns
  - cases
  - questions
formation:
  - wordType: genitive
    form: кого́, чего́
    example: Кого́ нет?
  - wordType: dative
    form: кому́, чему́
    example: Кому́ ты звони́шь?
  - wordType: instrumental
    form: кем, чем
    example: С кем ты живёшь?
  - wordType: prepositional
    form: о ком, о чём
    example: О чём ты ду́маешь?
detection:
  - - base: кто
    - pos:
        - genitive
  - - base: кто
    - pos:
        - dative
  - - base: кто
    - pos:
        - instrumental
  - - base: что
    - pos:
        - instrumental
---

**Кто** and **что** have the same endings as **он** and **э́тот**:

- **кто**: кого́, кому́, кого́, кем, о ком
- **что**: чего́, чему́, что, чем, о чём

The preposition comes first in the question, never at the end as in English:

- **С кем** ты был в кино́? Who were you at the movies **with**?
- **О чём** э́та кни́га? What is this book **about**?
- **У кого́** есть ключ? Who has the key?
- **Для кого́** э́тот пода́рок? Who is this present **for**?
- **Чем** ты пи́шешь? What are you writing with?

**Никто́** and **ничто́** do the same, with the preposition in the middle: **ни с кем, ни о чём, ни у кого́**: **Я ни с кем не говори́л.** I didn't talk to anybody.

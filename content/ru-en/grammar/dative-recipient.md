---
key: ru:grammar:dative-recipient
level: A2
pattern: отпра́вить посы́лку роди́телям
meaning: send to several people
themes:
  - cases
  - verbs
formation:
  - wordType: to several people
    form: -ам, -ям
    example: друзья́м, роди́телям
  - wordType: adjectives
    form: -ым, -им
    example: но́вым друзья́м
  - wordType: send
    form: отпра́вить, посла́ть + dative
    example: отпра́вить письмо́ де́тям
  - wordType: whose name on it
    form: кому́? от кого́?
    example: Кому́ э́то письмо́?
detection:
  - - base: отправить
      pos:
        - verb
  - - base: отправлять
      pos:
        - verb
  - - pos:
        - adjective
        - dative
        - p
    - pos:
        - noun
        - dative
        - p
---

When you send, write, give or show something, the thing is in the accusative and the person in the dative.

- Я отпра́вил **посы́лку роди́телям**. I sent a parcel to my parents.

In the plural the dative ends in **-ам, -ям**, for all genders: **студе́нтам, сёстрам, друзья́м, де́тям, лю́дям**. Its adjectives end in **-ым, -им**: **но́вым друзья́м, мои́м ста́рым роди́телям**.

To a **place**, though, it is **в** or **на** + accusative: **отпра́вить письмо́ в Москву́**.

On an envelope or in an e-mail you will see:

- **Кому́: А́нне** To: Anna
- **От кого́: Оле́г** From: Oleg

**Отпра́вить, отправля́ть** is the usual word for mail and messages; **посла́ть, посыла́ть** can be used for people too: **Ма́ма посла́ла меня́ в магази́н.**

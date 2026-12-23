---
key: ru:grammar:prepositional-pronouns
level: A1
pattern: обо мне, о тебе́
meaning: about me, about you
themes:
  - pronouns
  - cases
formation:
  - wordType: я, ты
    form: обо мне, о тебе́
    example: Он ду́мает обо мне.
  - wordType: он, она́
    form: о нём, о ней
    example: Я чита́л о нём.
  - wordType: мы, вы
    form: о нас, о вас
    example: Мы говори́ли о вас.
  - wordType: они́
    form: о них
    example: Я не ду́маю о них.
  - wordType: кто, что
    form: о ком, о чём
    example: О ком ты говори́шь?
detection:
  - - base: о
    - base: я
      pos:
        - prepositional
  - - base: о
    - base: ты
      pos:
        - prepositional
  - - base: о
    - base: он
      pos:
        - prepositional
  - - base: о
    - base: она
      pos:
        - prepositional
  - - base: о
    - base: мы
      pos:
        - prepositional
  - - base: о
    - base: вы
      pos:
        - prepositional
  - - base: о
    - base: они
      pos:
        - prepositional
---

After **о** the pronouns are **мне, тебе́, нём, ней, нас, вас, них**. With **мне** the preposition grows: **обо мне**.

- Ты ду́маешь обо мне? Do you think about me?
- Э́то Анто́н. Я тебе́ о нём расска́зывал. This is Anton. I told you about him.
- О ком вы говори́те? Who are you talking about?
  As after **у**, the forms of он, она́ and они́ start with **н**: **о нём, о ней, о них**. A thing can be meant too: **Э́то хоро́ший фильм. Я о нём чита́ла.**
  The same forms come after **в** and **на**: **в нём** (in it), **на ней** (on it, or "she is wearing").

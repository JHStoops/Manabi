---
key: ru:grammar:reported-commands
level: B2
pattern: он сказа́л, что́бы я ушёл
meaning: tell somebody to
themes:
  - verbs
  - conjunctions
  - moods
formation:
  - wordType: tell somebody to
    form: сказа́ть, что́бы + past
    example: Он сказа́л, что́бы я ушёл.
  - wordType: ask
    form: проси́ть, что́бы; проси́ть + infinitive
    example: Она́ про́сит нас не спо́рить.
  - wordType: advise, forbid
    form: сове́товать, запрети́ть + dative + infinitive
    example: Ма́ма запрети́ла мне дра́ться.
  - wordType: report a fact
    form: сказа́ть, что
    example: Он сказа́л, что я ушёл.
detection:
  - - base: сказать
      pos:
        - verb
    - base: чтобы
  - - base: просить
      pos:
        - verb
    - base: чтобы
  - - base: просить
      pos:
        - verb
---

A command turns into **что́бы** + **past** when you report it:

- «Уходи́!» → Он сказа́л, **что́бы я ушёл**. He told me to go.
- «Не спо́рьте!» → Она́ сказа́ла, **что́бы мы не спо́рили**. She told us not to argue.

Compare the fact: Он сказа́л, **что** я ушёл. He said that I had gone. One small word changes everything.

With **проси́ть** you can also use the infinitive: **Она́ про́сит нас не спо́рить.** **Сове́товать** and **запрети́ть** always take the **dative** and the infinitive: **Он посове́товал ей уступи́ть.**

Quarrels:

- **обвиня́ть** + accusative + **в** + prepositional: **Он обвини́л меня́ во лжи.** He accused me of lying.
- **мири́ться с** + instrumental: to make up
- **уступи́ть** + dative: to give in to
- **вме́шиваться в** + accusative: **Не вме́шивайся в наш разгово́р!**

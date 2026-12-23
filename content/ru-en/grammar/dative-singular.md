---
key: ru:grammar:dative-singular
level: A1
pattern: ма́ме, бра́ту
meaning: 'to someone: the dative case'
themes:
  - cases
  - nouns
formation:
  - wordType: masculine, neuter
    form: -у, -ю
    example: брат, бра́ту; учи́тель, учи́телю
  - wordType: feminine -а, -я
    form: -е
    example: ма́ма, ма́ме; тётя, тёте
  - wordType: feminine -ь, names in -ия
    form: -и
    example: дочь, до́чери; Мари́я, Мари́и
  - wordType: adjectives
    form: -ому, -ему; -ой, -ей
    example: но́вому дру́гу, мое́й сестре́
detection:
  - - pos:
        - verb
    - pos:
        - noun
        - dative
  - - base: помогать
    - pos:
        - dative
  - - base: звонить
    - pos:
        - dative
---

The **dative** is the case of the person who gets something. It answers **кому́?** (to whom?).

- Я дал бра́ту кни́гу. I gave my brother a book.
- Она́ подари́ла ма́ме цвето́к. She gave Mom a flower.

Masculine words take **-у** or **-ю**; feminine ones take **-е**, just as in the prepositional.

Some verbs take a dative where English has a plain object:

- **помога́ть, помо́чь**: Я помога́ю ба́бушке. I help Grandma.
- **звони́ть, позвони́ть**: Он позвони́л врачу́. He called the doctor.
- **отвеча́ть, отве́тить**: Она́ отве́тила учи́телю. She answered the teacher.

But **поздравля́ть** takes the accusative: **поздра́вить ма́му**.

**Дать** and **дава́ть** give anything; **дари́ть** and **подари́ть** only presents.

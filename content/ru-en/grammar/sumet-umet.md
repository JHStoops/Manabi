---
key: ru:grammar:sumet-umet
level: B1
pattern: уме́ть, суме́ть, мочь
meaning: know how to, manage to
themes:
  - verbs
  - aspect
formation:
  - wordType: know how
    form: уме́ть + infinitive
    example: Он уме́ет пла́вать.
  - wordType: managed, will manage
    form: суме́ть + perfective infinitive
    example: Он суме́л найти́ ключ.
  - wordType: can, may
    form: мочь, смочь + infinitive
    example: Я не могу́ прийти́.
  - wordType: try
    form: стара́ться, постара́ться + infinitive
    example: Я стара́юсь поня́ть.
detection:
  - - base: уметь
      pos:
        - verb
  - - base: суметь
      pos:
        - verb
  - - base: стараться
      pos:
        - verb
  - - base: постараться
      pos:
        - verb
---

Three kinds of "can":

- **уме́ть**: a skill you learned: **Она́ уме́ет чита́ть по-кита́йски.**
- **мочь**: it is possible now: **Сего́дня я могу́ помо́чь.**
- **суме́ть**: to manage, with some effort: **Он суме́л объясни́ть э́то пра́вило.** He managed to explain this rule.

**Суме́ть** is perfective, so **суме́ю** is the future: **Ты суме́ешь!** You'll manage it!

To try:

- **стара́ться** (imperfective) to do one's best: **Он о́чень стара́ется.**
- **постара́ться** (once): **Я постара́юсь прийти́.** I'll try to come.
- **про́бовать, попро́бовать** to give it a go, to taste

After **стара́ться** both aspects are possible: **стара́ться говори́ть ме́дленно** (always), **постара́ться не опозда́ть** (this time).

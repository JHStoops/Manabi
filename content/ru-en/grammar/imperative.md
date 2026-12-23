---
key: ru:grammar:imperative
level: A1
pattern: чита́й, чита́йте; говори́те
meaning: telling someone to do something
themes:
  - verbs
  - imperative
formation:
  - wordType: after a vowel
    form: -й, -йте
    example: чита́й, чита́йте
  - wordType: after a consonant
    form: -и, -ите
    example: говори́, говори́те; пиши́, пиши́те
  - wordType: stress before the end
    form: -ь, -ьте
    example: встань, вста́ньте; забу́дь
  - wordType: -ся verbs
    form: -йся, -йтесь; -ись, -итесь
    example: одева́йся; учи́тесь
detection:
  - - pos:
        - verb
        - imperative
---

Take the **они́** form and cut off its ending.

- A vowel is left: add **-й**. они́ чита́ют, **чита́й**; они́ рабо́тают, **рабо́тай**
- A consonant is left: add **-и**. они́ говоря́т, **говори́**; они́ пи́шут, **пиши́**
- A few have only **-ь**: **встань, забу́дь**
  For several people, or politely, add **-те**: **чита́йте, говори́те, вста́ньте**.
- Повтори́те, пожа́луйста! Please repeat!
- Иди́ сюда́! Come here!
  A perfective verb asks for one thing now: **Скажи́те, пожа́луйста, где метро́?** Tell me, please, where is the subway?
  You know some already: **здра́вствуйте** is the command of **здра́вствовать**, "be well", and **извини́те** is "excuse".
  Special ones: **дай, да́йте** (give), **ешь, е́шьте** (eat), **пей, пе́йте** (drink).

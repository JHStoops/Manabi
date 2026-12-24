---
key: ru:grammar:podverzhen
level: C1
pattern: подве́ржен чему́, подве́ргнуться
meaning: be subject to, undergo
themes:
  - health
  - adjectives
  - verbs
formation:
  - wordType: prone to, exposed to
    form: подве́ржен + dative
    example: подве́ржен просту́де
  - wordType: undergo
    form: подверга́ться, подве́ргнуться + dative
    example: подве́ргнуться опера́ции
  - wordType: put somebody through
    form: подверга́ть, подве́ргнуть + accusative + dative
    example: подве́ргнуть больно́го ри́ску
  - wordType: resistant to
    form: усто́йчив к + dative
    example: усто́йчив к хо́лоду
detection:
  - - base: подверженный
  - - base: подвергаться
      pos:
        - verb
  - - base: подвергнуть
      pos:
        - verb
---

Medical and formal texts have a family of words built on "being put under" something. They all take the **dative**:

- **подве́ржен** (short adjective) prone to, with **подве́ржена, подве́ржены**: **Он подве́ржен просту́дам.** He catches colds easily.
- **подверга́ться, подве́ргнуться** to undergo, to be exposed to: **Он подве́ргся опера́ции.** **Страна́ подве́рглась нападе́нию.**
- **подверга́ть, подве́ргнуть** + accusative + dative: **подве́ргнуть жизнь опа́сности** to put a life in danger.

The past of **подве́ргнуться** loses **-ну-**: **подве́ргся, подве́рглась, подве́рглись**.

The noun is **предрасполо́женность к** + dative, a predisposition: **предрасполо́женность к диабе́ту**.

Other links in medical texts:

- **страда́ть** + instrumental: **страда́ть диабе́том**; but **страда́ть от** + genitive for pain: **страда́ть от бо́ли**
- **приви́вка, вакци́на от** or **про́тив** + genitive
- **до́за** + genitive: **до́за лека́рства**

---
key: ru:grammar:pogib-smert
level: B2
pattern: у́мер от ра́ка, поги́б в ава́рии
meaning: 'die: which verb, which case'
themes:
  - verbs
  - cases
formation:
  - wordType: die of illness, age
    form: умере́ть от + genitive
    example: умере́ть от ра́ка
  - wordType: die in an accident, war
    form: поги́бнуть, погиба́ть в + prepositional
    example: поги́бнуть в ава́рии
  - wordType: drown
    form: утону́ть, тону́ть
    example: Он чуть не утону́л.
  - wordType: survive
    form: вы́жить, выжива́ть
    example: Он вы́жил.
detection:
  - - base: погибнуть
      pos:
        - verb
  - - base: погибать
      pos:
        - verb
  - - base: умереть
      pos:
        - verb
  - - base: выжить
      pos:
        - verb
---

Russian chooses its verb by how life ends:

- **умере́ть** — of illness or old age: **умере́ть от ра́ка** (**от** + genitive)
- **поги́бнуть** — in an accident, a disaster, a war: **поги́бнуть в ава́рии, на войне́**
- **утону́ть** — to drown; of a ship: to sink

The past of **поги́бнуть** drops **-ну-**: **он поги́б, она́ поги́бла, они́ поги́бли**. The same with **умере́ть**: **он у́мер, она́ умерла́**.

The opposite is **вы́жить**: **Из десяти́ челове́к вы́жил оди́н.** One out of ten survived.

**Чуть не** + past is "almost": **Он чуть не утону́л.** He nearly drowned.

Words for the last day: **по́хороны** (plural only), **моги́ла, гроб, кла́дбище**: **на кла́дбище**. **Похорони́ть** + accusative is to bury.

**Дом престаре́лых** is a home for old people, **инвали́д** a disabled person, **незря́чий** the polite word for blind.

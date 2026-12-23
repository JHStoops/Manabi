---
key: ru:grammar:some-of
level: A1
pattern: стака́н воды́, немно́го хле́ба
meaning: 'quantities: a glass of water'
themes:
  - cases
  - numbers
formation:
  - wordType: a container
    form: genitive
    example: стака́н воды́, ча́шка ча́я
  - wordType: a measure
    form: genitive
    example: кило́ мя́са, литр молока́
  - wordType: much, little
    form: мно́го, ма́ло, немно́го + genitive
    example: мно́го сне́га
  - wordType: more, less
    form: бо́льше
    example: бо́льше воды́
detection:
  - - base: много
    - pos:
        - noun
        - genitive
  - - base: мало
    - pos:
        - noun
        - genitive
  - - base: стакан
    - pos:
        - noun
        - genitive
  - - base: литр
    - pos:
        - noun
        - genitive
  - - base: бутылка
    - pos:
        - noun
        - genitive
---

After a container, a measure or a word for an amount, the thing is in the genitive. It is the "of" of English:

- стака́н воды́: a glass of water
- буты́лка молока́: a bottle of milk
- кило́ карто́шки: a kilo of potatoes

**Мно́го** (much, a lot of), **ма́ло** (little, not enough), **немно́го** (a little) and **бо́льше** (more) work the same way: **мно́го хле́ба, ма́ло вре́мени, немно́го са́хара**.

Compare **Я хочу́ во́ду** (the water) with **Я хочу́ стака́н воды́**.

**Полкило́** and **полчаса́** are half of a thing: **полкило́ сы́ра**, half a kilo of cheese.

**Смета́на** is sour cream; Russians put it on soup and **пирожки́** (little pies).

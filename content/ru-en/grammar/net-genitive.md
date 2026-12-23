---
key: ru:grammar:net-genitive
level: A1
pattern: нет вре́мени
meaning: there is no, I have no
themes:
  - cases
  - sentences
formation:
  - wordType: there is no
    form: нет + genitive
    example: Здесь нет магази́на.
  - wordType: I have no
    form: у меня́ нет + genitive
    example: У меня́ нет бра́та.
  - wordType: without
    form: без + genitive
    example: ко́фе без са́хара
  - wordType: time
    form: вре́мя, вре́мени
    example: Нет вре́мени.
detection:
  - - base: нет
    - pos:
        - noun
        - genitive
  - - base: без
    - pos:
        - noun
        - genitive
---

The opposite of **есть** is **нет**, and the missing thing goes into the genitive:

- У меня́ есть слова́рь. У меня́ нет словаря́. I have a dictionary. I have no dictionary.
- Здесь нет ба́нка. There is no bank here.
- А́нны нет до́ма. Anna is not at home.

So **нет** has two uses: "no" as an answer, and "there is no". Do not say **не есть**.

**Вре́мя** has an odd genitive: **вре́мени**. **У меня́ нет вре́мени** (I have no time) is worth learning as a whole.

**Без** (without) takes the genitive as well: **чай без са́хара** (tea without sugar), **хлеб без ма́сла**.

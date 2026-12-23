---
key: ru:grammar:genitive-singular
level: A1
pattern: из Москвы́, с рабо́ты
meaning: 'from: the genitive case'
themes:
  - cases
  - prepositions
formation:
  - wordType: masculine
    form: -а, -я
    example: го́род, города́; слова́рь, словаря́
  - wordType: neuter
    form: -а, -я
    example: мо́ре, мо́ря
  - wordType: feminine -а
    form: -ы, -и
    example: шко́ла, шко́лы; кни́га, кни́ги
  - wordType: feminine -я, -ь
    form: -и
    example: дере́вня, дере́вни; дочь, до́чери
  - wordType: adjective
    form: -ого, -его́; -ой, -ей
    example: большо́го го́рода, но́вой шко́лы
detection:
  - - base: из
    - pos:
        - noun
        - genitive
        - s
  - - base: с
    - pos:
        - noun
        - genitive
        - s
  - - base: откуда
---

The **genitive** case has many uses. The first: it follows **из** and **с**, "from".

- Masculine and neuter words take **-а** or **-я**: **из го́рода, с мо́ря**.
- Feminine words take **-ы** or **-и**: **из Москвы́, из Росси́и, с рабо́ты**.

**Из** is the way back from **в**, and **с** the way back from **на**:

- в шко́лу, из шко́лы
- на рабо́ту, с рабо́ты

**Отку́да вы?** Where are you from? **Я из Аме́рики.** I'm from America.

"From here" is **отсю́да**, and "from there" is **отту́да**.

The four directions use **на**: **на се́вере, на ю́ге, на за́паде, на восто́ке** (in the north …), so "from the south" is **с ю́га**.

---
key: ru:grammar:genitive-adjectives
level: A2
pattern: све́жей ры́бы, бе́лого хле́ба
meaning: adjectives in the genitive
themes:
  - adjectives
  - cases
formation:
  - wordType: masculine, neuter
    form: -ого, -его
    example: све́жего хле́ба, си́него мо́ря
  - wordType: feminine
    form: -ой, -ей
    example: све́жей ры́бы, си́ней реки́
  - wordType: said
    form: -ого, -его with a v sound
    example: бе́лого
  - wordType: мой, э́тот, оди́н
    form: моего́, э́того, одного́; мое́й, э́той, одно́й
    example: без э́того су́па
detection:
  - - pos:
        - adjective
        - genitive
        - m
    - pos:
        - noun
        - genitive
  - - pos:
        - adjective
        - genitive
        - f
    - pos:
        - noun
        - genitive
  - - pos:
        - determiner
        - genitive
    - pos:
        - noun
        - genitive
---

When a noun stands in the genitive, its adjective joins it.

- Masculine and neuter: **-ого** (soft: **-его**). The г is said like **v**.
  кусо́к **бе́лого** хле́ба, стака́н **холо́дного** молока́
- Feminine: **-ой** (soft: **-ей**).
  кусо́к **све́жей** ры́бы, ча́шка **горя́чей** во́ды

After **ж, ш, ч, щ** an unstressed ending is written with **е**: **све́жего, хоро́шей, горя́чего**.

You need it after amounts, after **нет** and **без**, with **из, от, у, для, по́сле, до**, and for "of":

- У нас нет **чёрного ча́я**. We have no black tea.
- суп без **жи́рного мя́са** soup without fatty meat
- вкус **ки́слого я́блока** the taste of a sour apple

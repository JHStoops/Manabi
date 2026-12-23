---
key: es:grammar:relative-commas
level: B2
pattern: que, el cual, lo cual
meaning: with commas or without
themes:
  - connecting
  - style
formation:
  - wordType: 'tells which ones: no comma'
    form: noun + que + verb
    example: los versos que riman
  - wordType: 'adds a remark: commas'
    form: noun, + que, el cual, quien + verb,
    example: Lorca, que era poeta, …
  - wordType: about the whole idea
    form: …, lo que / lo cual + verb
    example: …, lo cual es raro
  - wordType: person, with commas
    form: ', quien, quienes + verb'
    example: mi editor, quien…
  - wordType: after long prepositions
    form: sin, durante, a causa + del cual, de la cual
    example: la noche durante la cual
  - wordType: some of whom, which
    form: algunos de los cuales, la mayoría de las cuales
    example: …, algunos de los cuales
detection:
  - - surface: lo
    - surface: cual
  - - surface: el
    - surface: cual
  - - surface: la
    - surface: cual
  - - surface: los
    - surface: cuales
  - - surface: las
    - surface: cuales
related:
  - es:grammar:cuyo-review
  - es:grammar:quien-relative
---

One comma can change the number of poets.

- **Los poetas que beben mueren jóvenes.** Those poets who drink die young. (only those)
- **Los poetas, que beben, mueren jóvenes.** Poets, who drink, die young. (all of them!)

**No commas**: the sentence chooses. Use **que**.

**With commas**: it adds a remark, and you could take it out. You may use **que**, or in writing **el cual, la cual, quien**: **El editor, quien no había leído el libro, lo rechazó.**

A name is already unique, so it always takes commas: **Neruda, que nació en Chile, …**

**Lo cual, lo que** take up the whole sentence before: **Nadie aplaudió, lo cual me sorprendió**. "Nobody clapped, which surprised me." Never **que me sorprendió** or **cual me sorprendió**.

**El cual** is also useful after long prepositions, **la pared detrás de la cual…**, and for parts: **Escribió diez libros, tres de los cuales se perdieron**, "three of which were lost".

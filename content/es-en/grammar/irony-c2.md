---
key: es:grammar:irony-c2
level: C2
pattern: menuda ayuda, valiente amigo
meaning: irony with ordinary words
themes:
  - style
  - feelings
  - adjectives
formation:
  - wordType: some …! (= bad)
    form: menudo, vaya, bonito, valiente + noun
    example: ¡Valiente amigo!
  - wordType: how very…!
    form: sí que, pues sí que, mira que
    example: ¡Pues sí que estamos bien!
  - wordType: a fat lot of
    form: para lo que…, para… que…
    example: para lo que sirve
  - wordType: as if
    form: como si + -ra; ni que + -ra
    example: ¡Como si fuera fácil!
  - wordType: I'd have liked nothing better
    form: lo que faltaba, solo faltaba
    example: ¡Lo que nos faltaba!
  - wordType: poor…; my dear
    form: el pobre, el muy + adjective
    example: El muy tonto se lo creyó.
  - wordType: signals of irony
    form: por supuesto, sin duda, claro
    example: Claro, como eres rico…
detection:
  - - surface: menuda
  - - surface: menudo
  - - surface: valiente
    - pos:
        - noun
  - - surface: lo
    - surface: que
    - surface: faltaba
  - - surface: como
    - surface: si
related:
  - es:grammar:rhetorical-questions
  - es:grammar:exclamation-c2
  - es:grammar:litotes
---

Irony says one thing so that you hear the other. The words are ordinary; the order and the tone give it away.

**Adjective first**: **¡Valiente amigo!** "A fine friend you are!" **¡Menuda ayuda!** "Some help!" **¡Bonita manera de persuadir!** After the noun it would be sincere: **un amigo valiente** is a brave friend.

**Vaya**: may be admiration or scorn: **¡Vaya argumento!** Only the voice decides.

**El muy + adjective**: **El muy cínico me dio la mano**, "The cynic actually shook my hand".

**¡Lo que faltaba!** "That's all I needed!"

**¡Como si fuera tan fácil!** "As if it were that easy!"

**Claro, como…**: **Claro, como a ti no te duele…** "Of course, since it doesn't hurt you…"

**¡Mira que eres…!**: **¡Mira que eres pesado!** "You really are a pain!"

**¡Pues sí que…!**: **¡Pues sí que empezamos bien!** "Well, that's a great start!"

**In writing** there is no tone, so be careful: readers take irony at its word, above all in messages. Foreigners' irony, more so.

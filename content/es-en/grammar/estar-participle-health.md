---
key: es:grammar:estar-participle-health
level: A2
pattern: está roto, está enfermo
meaning: states of the body
themes:
  - ser and estar
  - feelings
formation:
  - wordType: health
    form: estar + adjective
    example: Está enferma. Está sano.
  - wordType: after something happened
    form: estar + participle
    example: Tiene el brazo roto.
  - wordType: a part of the body
    form: tener + el, la + noun + participle
    example: Tengo los pies hinchados.
  - wordType: position
    form: estar sentado, acostado, parado
    example: Está acostado.
  - wordType: life
    form: estar vivo, muerto, embarazada
    example: Está vivo.
detection:
  - - base: tener
      pos:
        - verb
    - pos:
        - determiner
    - pos:
        - noun
    - pos:
        - adjective
  - - base: estar
      pos:
        - verb
    - pos:
        - verb
        - participle
related:
  - es:grammar:participle-adjective
  - es:grammar:estar-feelings
  - es:grammar:me-duele
  - es:grammar:article-instead-possessive
---

The state of the body goes with **estar**, never with **ser**, even if it lasts for a long time.

- Marta está enferma. Marta is sick.
- El paciente está dormido. The patient is asleep.
- Las plantas están muertas. The plants are dead.

**Vivo** and **muerto** go with **estar** too, although death is forever. It is the result that counts.

For one part of the body, use **tener**, the article and a participle: **Tengo la pierna rota**, "I have a broken leg"; **Tiene los ojos cerrados**, "His eyes are closed". The participle agrees with the part, not with the person: **Luis tiene la mano infectada**.

**Estar bien** and **estar mal** talk about health: **¿Estás bien?** With **ser**, some words change: **Es una persona muy viva**, "She's a very lively person".

"Standing" is **parado** or **de pie**.

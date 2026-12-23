---
key: es:grammar:gerund-c2
level: C2
pattern: llegando que llegó
meaning: gerunds of speech and of books
themes:
  - verbs
  - time
  - conditions
  - style
formation:
  - wordType: with its own subject
    form: gerund + subject
    example: estando yo allí
  - wordType: having done
    form: habiendo + participle
    example: habiendo firmado
  - wordType: even though; being
    form: aun + gerund; siendo como es
    example: aun siendo rico
  - wordType: the moment that (popular)
    form: en + gerund (old); llegando que + verb
    example: en llegando mayo
  - wordType: by doing; if you do
    form: gerund = if
    example: viviendo aquí, aprenderás
  - wordType: be on one's way, gradually
    form: ir, venir, andar, quedarse + gerund
    example: se fue quedando solo
  - wordType: not in Spanish
    form: gerund as adjective; result after
    example: '(none): que contiene'
detection:
  - - surface: habiendo
    - pos:
        - verb
        - participle
  - - surface: aun
    - pos:
        - verb
        - gerund
  - - surface: siendo
    - surface: como
  - - surface: estando
related:
  - es:grammar:gerund-uses
  - es:grammar:gerund-errors
  - es:grammar:participle-absolute
  - es:grammar:infinitive-c1
---

**Its own subject**, after the gerund: **Estando yo en Siria, estalló la guerra.** "While I was in Syria, war broke out." **Siendo tú el jefe, decide tú.** "Since you're the boss, you decide."

**Before that**: **Habiendo dimitido el presidente, se convocaron elecciones.** "The president having resigned, …"

**Although**: **aun sabiendo que era ilegal**, "even knowing it was illegal". **Siendo como es extremeño**, "seeing that he's from Extremadura".

**In villages and old songs**: **en llegando mayo**, "as soon as May comes".

**A slow change**: **Se fue quedando solo**, "Little by little he was left alone".

**Pictures**: captions love it: **Niños jugando en la calle**. A gerund may describe a noun only in captions, with **ardiendo** and **hirviendo** (**agua hirviendo**), or after **ver, oír**.

**What to avoid**: the "gerund of result": _Se cayó, muriendo poco después_. Say **y murió poco después**. And _una ley regulando…_: **una ley que regula**.

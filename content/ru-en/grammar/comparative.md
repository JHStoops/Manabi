---
key: ru:grammar:comparative
level: A1
pattern: бо́льше, интере́снее
meaning: more, bigger, than
themes:
  - adjectives
  - adverbs
formation:
  - wordType: regular
    form: -ее
    example: интере́сный, интере́снее; бы́стро, быстре́е
  - wordType: short ones
    form: -е
    example: дорого́й, доро́же; молодо́й, моло́же
  - wordType: special
    form: бо́льше, ме́ньше, лу́чше, ху́же
    example: Э́тот дом бо́льше.
  - wordType: than
    form: чем, or genitive
    example: бо́льше, чем дом; бо́льше до́ма
  - wordType: with any adjective
    form: бо́лее + adjective
    example: бо́лее интере́сный фильм
detection:
  - - pos:
        - adjective
        - comparative
  - - pos:
        - adverb
        - comparative
---

To compare, put **-ее** in place of the ending. The new word never changes: **краси́вый, краси́вее; бы́стрый, быстре́е; хо́лодно, холодне́е**.

- Э́тот фильм интере́снее. This movie is more interesting.
- Сего́дня холодне́е, чем вчера́. Today it is colder than yesterday.
  "Than" is **чем** with a comma, or no word at all and the genitive: **Мой брат ста́рше, чем я** or **Мой брат ста́рше меня́.** My brother is older than me.
  The most common ones are irregular:
- большо́й: **бо́льше**; ма́ленький: **ме́ньше**
- хоро́ший, хорошо́: **лу́чше**; плохо́й, пло́хо: **ху́же**
- дорого́й: **доро́же**; дешёвый: **деше́вле**
- молодо́й: **моло́же**; ста́рый: **ста́рше** (people)
  Before a noun use **бо́лее**: **бо́лее интере́сная кни́га**.

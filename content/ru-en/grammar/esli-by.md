---
key: ru:grammar:esli-by
level: B1
pattern: е́сли бы у меня́ бы́ло вре́мя
meaning: if I had
themes:
  - conjunctions
  - verbs
formation:
  - wordType: real
    form: е́сли + future
    example: Е́сли бу́дет вре́мя, я приду́.
  - wordType: unreal
    form: е́сли бы + past, past + бы
    example: Е́сли бы у меня́ бы́ло вре́мя, я бы пришёл.
  - wordType: place of бы
    form: after е́сли, near the verb
    example: Е́сли бы я знал, я бы сказа́л.
  - wordType: if I were you
    form: На ва́шем ме́сте я бы …
    example: На твоём ме́сте я бы молча́л.
detection:
  - - base: если
    - base: бы
  - - base: бы
    - pos:
        - verb
        - past
    - base: бы
---

Compare two "ifs":

- **Е́сли** у меня́ **бу́дет** вре́мя, я **приду́**. If I have time, I'll come. (It may happen.)
- **Е́сли бы** у меня́ **бы́ло** вре́мя, я **бы пришёл**. If I had time, I would come. (But I haven't.)

In the unreal sentence both halves have **бы** and the **past** form: **е́сли бы** at the beginning of one, **бы** near the verb of the other.

The same sentence can also be about the past: "If I had had time, I would have come." Only the context tells.

- **Е́сли бы** я **был** пти́цей, я **бы** лета́л. If I were a bird, I would fly.
- **Что бы ты сде́лал, е́сли бы у тебя́ был миллио́н?**

"If I were you" is **на твоём ме́сте, на ва́шем ме́сте** (in your place): **На твоём ме́сте я бы молча́л.**

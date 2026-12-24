---
key: ru:grammar:date-genitive
level: A2
pattern: двадца́того ма́я
meaning: on the twentieth of May
themes:
  - time
  - cases
  - numbers
formation:
  - wordType: what date is it?
    form: ordinal in -ое
    example: Сего́дня двадца́тое ма́я.
  - wordType: on what date?
    form: ordinal in -ого
    example: Он прие́хал двадца́того ма́я.
  - wordType: question
    form: Како́е число́? Како́го числа́?
    example: Како́го числа́ пра́здник?
  - wordType: from one date to another
    form: с + genitive, до + genitive
    example: с пя́того до деся́того ию́ня
detection:
  - - pos:
        - adjective
        - genitive
    - base: май
  - - pos:
        - adjective
        - genitive
    - base: июнь
  - - base: какой
    - base: число
---

Two questions, two forms:

- **Како́е сего́дня число́?** Сего́дня **двадца́тое** ма́я. It is the twentieth. (nominative, neuter, because of **число́**)
- **Како́го числа́** ты прие́хал? Я прие́хал **двадца́того** ма́я. On the twentieth. (genitive, no preposition!)

The month is in the genitive in both: **ма́я, ию́ня, сентября́**.

In compound numbers only the last word changes: **два́дцать пя́того декабря́** on the twenty-fifth of December.

From … to: **с пе́рвого до деся́того ию́ля**.

Holidays to try it on: **пе́рвого января́** (New Year), **седьмо́го января́** (Russian Christmas), **восьмо́го ма́рта** (Women's Day), **девя́того ма́я** (Victory Day).

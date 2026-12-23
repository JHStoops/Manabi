---
key: ru:grammar:k-ot
level: A1
pattern: к врачу́, от врача́
meaning: to and from a person
themes:
  - prepositions
  - cases
formation:
  - wordType: to a person
    form: к + dative
    example: к врачу́, ко мне
  - wordType: from a person
    form: от + genitive
    example: от врача́, от меня́
  - wordType: at a person's
    form: у + genitive
    example: у врача́, у меня́
  - wordType: along, around, by
    form: по + dative
    example: по у́лице, по го́роду
detection:
  - - base: к
    - pos:
        - dative
  - - base: от
    - pos:
        - genitive
  - - base: по
    - pos:
        - noun
        - dative
---

With people, Russian does not use в, на and из, but three other words:

- Я иду́ **к врачу́**. I am going to the doctor.
- Я был **у врача́**. I was at the doctor's.
- Я иду́ **от врача́**. I am coming from the doctor.
  So **к бра́ту** is "to my brother's place", and **от бра́та** "from my brother's". A letter is **от дру́га**, from a friend.
  **К** with places means "toward, up to": **Авто́бус подошёл к остано́вке.** Before **мне** it is **ко мне: Приходи́ ко мне!** Come to my place!
  After **к** pronouns get an **н**: **к нему́, к ней, к ним**. So do they after **от**: **от него́**.
  **По** with the dative is "along" or "around": **гуля́ть по го́роду, идти́ по у́лице**.

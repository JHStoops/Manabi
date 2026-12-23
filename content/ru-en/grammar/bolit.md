---
key: ru:grammar:bolit
level: A1
pattern: у меня́ боли́т голова́
meaning: something hurts
themes:
  - sentences
  - health
formation:
  - wordType: one thing
    form: у меня́ боли́т
    example: У меня́ боли́т голова́.
  - wordType: several things
    form: у меня́ боля́т
    example: У меня́ боля́т но́ги.
  - wordType: the past
    form: боле́л, боле́ла, боле́ло, боле́ли
    example: У неё боле́л зуб.
  - wordType: it hurts
    form: бо́льно
    example: Мне бо́льно.
detection:
  - - base: болеть
      pos:
        - verb
        - 3s
  - - base: болеть
      pos:
        - verb
        - 3p
---

What hurts is the subject, and the person stands with **у** and the genitive:

- У меня́ боли́т голова́. My head hurts, I have a headache.
- У ребёнка боля́т у́ши. The child's ears hurt.
- Что у вас боли́т? Where does it hurt?
  You do not say "my": **у меня́** already tells whose head it is.
  **Бо́льно** is "it hurts", with the dative: **Мне бо́льно.** I'm in pain.
  The word **боле́ть** can also mean "to be ill": then the person is the subject, and the forms are other ones: **Он ча́сто боле́ет.** He is often ill.
  **Больно́й** is ill, or a patient; **здоро́вый** is healthy. **Ско́рая по́мощь** (literally "fast help") is an ambulance.

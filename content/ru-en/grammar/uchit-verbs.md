---
key: ru:grammar:uchit-verbs
level: A2
pattern: учи́ть, учи́ться, изуча́ть, научи́ть
meaning: learn, study, teach
themes:
  - verbs
formation:
  - wordType: learn by heart
    form: учи́ть, вы́учить + accusative
    example: учи́ть слова́
  - wordType: be a student
    form: учи́ться в, на + prepositional
    example: учи́ться в шко́ле
  - wordType: study a subject
    form: изуча́ть + accusative
    example: изуча́ть язы́к
  - wordType: teach somebody to
    form: научи́ть + accusative + infinitive
    example: научи́ть сы́на пла́вать
  - wordType: learn to
    form: научи́ться + infinitive
    example: научи́ться пла́вать
detection:
  - - base: учить
      pos:
        - verb
  - - base: учиться
      pos:
        - verb
  - - base: изучать
      pos:
        - verb
  - - base: научить
      pos:
        - verb
  - - base: научиться
      pos:
        - verb
---

English "learn, study, teach" and Russian do not match one to one.

- **учи́ть** слова́, пра́вило: to learn, to memorize. Result: **вы́учить**.
- **учи́ться** в шко́ле, в университе́те: to go to school, to be a student. No object!
- **изуча́ть** язы́к, литерату́ру: to study a subject. Result: **изучи́ть**.
- **занима́ться**: to do one's studies, to work at home or in the library.
- **научи́ть** бра́та чита́ть: to teach somebody to do something.
- **научи́ться** чита́ть: to learn how to do something.

- Она́ **у́чится** в университе́те и **изуча́ет** ру́сский язы́к. She goes to university and studies Russian.
- Кто **научи́л** тебя́ игра́ть в те́ннис? Who taught you to play tennis?
- Я **научи́лся** води́ть маши́ну. I have learned to drive.

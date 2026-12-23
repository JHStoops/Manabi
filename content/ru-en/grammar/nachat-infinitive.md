---
key: ru:grammar:nachat-infinitive
level: A2
pattern: нача́ть чита́ть, продолжа́ть чита́ть
meaning: begin, continue, finish doing
themes:
  - verbs
  - aspect
formation:
  - wordType: begin
    form: нача́ть, начина́ть + imperfective infinitive
    example: Он на́чал чита́ть.
  - wordType: go on
    form: продолжа́ть + imperfective infinitive
    example: Она́ продолжа́ет рабо́тать.
  - wordType: finish
    form: зако́нчить, ко́нчить + imperfective infinitive
    example: Мы зако́нчили писа́ть.
  - wordType: by itself
    form: нача́ться, продолжа́ться, ко́нчиться
    example: Уро́к начался́.
detection:
  - - base: начать
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: начинать
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: продолжать
      pos:
        - verb
    - pos:
        - verb
        - infinitive
  - - base: закончить
      pos:
        - verb
    - pos:
        - verb
        - infinitive
---

After verbs of beginning, continuing and finishing the infinitive is always **imperfective**: you begin or stop a process, not a result.

- Она́ начала́ **чита́ть** расска́з. She began to read a story. (never начала́ прочита́ть)
- Он продолжа́ет **учи́ть** ру́сский язы́к. He goes on learning Russian.
- Я зако́нчила **писа́ть** письмо́. I finished writing the letter.

If it begins by itself, the verb has **-ся**:

- Уро́к **начался́**. The lesson has begun.
- **Учи́тель на́чал уро́к.** The teacher began the lesson.

**Нача́ть**: **я начну́, ты начнёшь, они́ начну́т**; past **на́чал, начала́, на́чали**. With -ся: **начался́, начала́сь, начало́сь**.

**Продолжа́йте, пожа́луйста!** Go on, please!

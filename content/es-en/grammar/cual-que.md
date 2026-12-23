---
key: es:grammar:cual-que
level: A1
pattern: ¿cuál? ¿qué?
meaning: which? what?
themes:
  - questions
formation:
  - wordType: before a noun
    form: qué + noun
    example: ¿Qué libro lees?
  - wordType: what is (name it, pick it)
    form: cuál es, cuáles son
    example: ¿Cuál es tu número?
  - wordType: what is (explain it)
    form: qué es
    example: ¿Qué es una siesta?
  - wordType: with no noun, from a group
    form: cuál, cuáles + verb
    example: ¿Cuál prefieres?
detection:
  - - surface: cuál
    - base: ser
  - - surface: cuáles
    - base: ser
  - - surface: qué
    - pos:
        - noun
  - - surface: cuál
    - pos:
        - verb
  - - surface: cuáles
    - pos:
        - verb
related:
  - es:grammar:question-words
---

Both can be "what" or "which", so think about what you want to hear.

**¿Qué es…?** asks for an explanation: **¿Qué es una siesta?** "What is a siesta?" **¿Cuál es…?** asks for one answer out of many: **¿Cuál es tu número?** "What is your number?" With **tu, su, el, la** and a noun, you nearly always want **cuál**.

Before a noun, use **qué**: **¿Qué color prefieres?** In several countries you will also hear **¿Cuál color prefieres?**

When the noun is left out, use **cuál**, or **cuáles** for more than one:

- Hay dos camisetas. ¿Cuál quieres? There are two T-shirts. Which one do you want?
- ¿Cuáles son tus zapatos? Which are your shoes?
- ¿Cuál de los dos es más caro? Which of the two is more expensive?

Before other verbs, **qué** is "what": **¿Qué comes?**

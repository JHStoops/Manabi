---
key: ru:grammar:animate-accusative-adj
level: A2
pattern: ви́жу больши́х соба́к, моего́ кота́
meaning: people and animals as objects
themes:
  - cases
  - adjectives
formation:
  - wordType: a he-person, he-animal
    form: accusative = genitive
    example: Я ви́жу моего́ кота́.
  - wordType: a he-thing
    form: accusative = nominative
    example: Я ви́жу мой дом.
  - wordType: many people, animals
    form: accusative = genitive
    example: Я ви́жу больши́х соба́к.
  - wordType: she
    form: -ую, -у
    example: Я ви́жу большу́ю соба́ку.
detection:
  - - pos:
        - adjective
        - accusative
        - p
    - pos:
        - noun
        - accusative
        - p
  - - pos:
        - accusative
        - p
        - animate
---

The accusative asks: is it alive?

**One man or male animal**: like the genitive, with **-ого, -его**: **Я ви́жу моего́ ста́рого кота́. Ты зна́ешь но́вого учи́теля?**
**One he-thing**: like the nominative: **Я ви́жу но́вый дом.**

In the **plural** the question counts for all genders:

- alive: like the genitive: **Она́ лю́бит больши́х соба́к. Мы пригласи́ли на́ших друзе́й.**
- things: like the nominative: **Она́ лю́бит больши́е города́. Мы купи́ли но́вые кни́ги.**

So **соба́к** and **кни́ги** differ, though both are feminine words.

**Feminine singular** does not care: **большу́ю соба́ку, большу́ю ре́ку**.

Pronouns follow: **мои́х, твои́х, э́тих, всех** for the living, **мои́, твои́, э́ти, все** for things: **Я зна́ю всех э́тих люде́й. Я зна́ю все э́ти пе́сни.**

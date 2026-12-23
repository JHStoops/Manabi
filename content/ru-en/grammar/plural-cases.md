---
key: ru:grammar:plural-cases
level: A1
pattern: в дома́х, с друзья́ми
meaning: the plural of the other cases
themes:
  - cases
  - nouns
formation:
  - wordType: dative
    form: -ам, -ям
    example: друзья́м, де́тям, сёстрам
  - wordType: instrumental
    form: -ами, -ями
    example: с друзья́ми, с детьми́
  - wordType: prepositional
    form: -ах, -ях
    example: в дома́х, о де́тях
  - wordType: accusative
    form: things as the subject; people and animals as the genitive
    example: Я ви́жу столы́. Я ви́жу друзе́й.
  - wordType: pronouns, adjectives
    form: -им, -ими, -их
    example: мои́м но́вым друзья́м
detection:
  - - pos:
        - noun
        - p
        - dative
  - - pos:
        - noun
        - p
        - instrumental
  - - pos:
        - noun
        - p
        - prepositional
---

Good news: in the plural, all genders share the same endings.

- **-ам, -ям** to several: **Я помога́ю роди́телям.** I help my parents.
- **-ами, -ями** with several: **Он игра́ет с друзья́ми.** He plays with friends.
- **-ах, -ях** in, on, about several: **Мы говори́ли о фи́льмах.** We talked about movies.

The accusative has no ending of its own. For things use the nominative (**Я покупа́ю кни́ги**), for people and animals the genitive (**Я жду друзе́й, Я люблю́ соба́к**).

A few are special: **с детьми́, с людьми́**.

Adjectives go along: **но́вым друзья́м, с но́выми друзья́ми, о но́вых друзья́х**.

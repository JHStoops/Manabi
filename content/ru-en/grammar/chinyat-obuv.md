---
key: ru:grammar:chinyat-obuv
level: B1
pattern: здесь чи́нят о́бувь
meaning: something is being done, by nobody in particular
themes:
  - verbs
  - sentences
formation:
  - wordType: it is being done
    form: они-form, no subject
    example: Дом стро́ят.
  - wordType: it was done
    form: plural past, no subject
    example: Дом постро́или.
  - wordType: the thing
    form: accusative
    example: Здесь чи́нят о́бувь.
  - wordType: by itself
    form: verb + -ся
    example: Магази́н закрыва́ется.
detection:
  - - base: чинить
      pos:
        - verb
        - 3p
  - - base: строить
      pos:
        - verb
        - 3p
  - - base: ремонтировать
      pos:
        - verb
        - 3p
---

When it doesn't matter _who_ does something, Russian uses the verb in the **"they" form without они́**:

- **Здесь чи́нят о́бувь.** Shoes are repaired here.
- **Дом стро́ят.** The house is being built.
- **Дом постро́или.** The house was built. (past: the plural)

The thing stays an object, in the **accusative**: **Мою́ маши́ну ремонти́руют.** My car is being repaired. English has the passive here; in Russian conversation this is the natural way.

You know such sentences already: **Меня́ зову́т А́нна. Говоря́т, что бу́дет дождь. Мне сказа́ли, что…**

With **они́** it would mean certain people: **Они́ чи́нят о́бувь** (they, the two over there).

A few verbs in **-ся** also need nobody: **Магази́н закрыва́ется в де́вять. Как э́то называ́ется?**

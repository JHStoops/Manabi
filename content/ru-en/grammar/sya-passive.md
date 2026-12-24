---
key: ru:grammar:sya-passive
level: A2
pattern: дверь открыва́ется
meaning: things that open by themselves
themes:
  - verbs
  - reflexive
formation:
  - wordType: somebody does it
    form: открыва́ть + accusative
    example: Он открыва́ет дверь.
  - wordType: it happens by itself
    form: открыва́ться
    example: Дверь открыва́ется.
  - wordType: up and down
    form: поднима́ться, подня́ться
    example: Они́ поднима́ются по ле́стнице.
  - wordType: is called
    form: называ́ться
    example: Как э́то называ́ется?
detection:
  - - base: открываться
      pos:
        - verb
  - - base: закрываться
      pos:
        - verb
  - - base: подниматься
      pos:
        - verb
---

Many Russian verbs come in two forms. Without **-ся** somebody does it to a thing. With **-ся** the thing does it by itself, or we don't say who.

- Ма́ма **открыва́ет** дверь. Дверь **открыва́ется**. Mom opens the door. The door opens.
- Мы **начина́ем** уро́к. Уро́к **начина́ется**.
- Он **поднима́ет** я́щик. Он **поднима́ется** по ле́стнице. He lifts the box. He goes up the stairs.

That is how you ask about shops and rules:

- Во ско́лько **открыва́ется** банк? What time does the bank open?
- Магази́н **закрыва́ется** в де́вять. The store closes at nine.
- Как э́то **называ́ется**? What is this called?

After a vowel the ending is **-сь**: **дверь откры́лась, я поднима́юсь**. A verb with **-ся** never has an accusative object.

---
key: es:grammar:agreement-c2
level: C2
pattern: soy yo quien lo dice, tú y él saben
meaning: agreement that makes you stop and think
themes:
  - verbs
  - pronouns
  - nouns
  - style
formation:
  - wordType: I am the one who
    form: soy yo quien/el que + él verb
    example: soy yo quien lo dice
  - wordType: one of those who
    form: soy de los que, uno de los que + plural
    example: uno de los que ganaron
  - wordType: you and he; you and I
    form: tú y él → ustedes; tú y yo → nosotros
    example: tú y yo sabemos
  - wordType: subjects after the verb
    form: plural, or the nearest
    example: Me gusta el queso y el pan.
  - wordType: one idea in two words
    form: singular
    example: el ir y venir cansa
  - wordType: or; neither… nor
    form: singular or plural
    example: ni él ni ella vino/vinieron
  - wordType: adjective after two nouns
    form: masculine plural
    example: una yegua y un toro negros
detection:
  - - surface: yo
    - surface: quien
  - - surface: los
    - surface: que
    - pos:
        - verb
  - - surface: tú
    - surface: y
    - pos:
        - pronoun
related:
  - es:grammar:quantity-agreement
  - es:grammar:cleft-ser
  - es:grammar:correlatives
---

Even native speakers stop and think here.

**Soy yo quien…**: the verb after **quien, el que** goes in the third person: **Soy yo quien lo dice**. With **el que**, some say **el que lo digo**; both are accepted. In the plural there is only one: **Somos nosotros los que pagamos**.

**Uno de los que** + plural: **Fue uno de los que ayudaron.** (The singular is heard too.)

**Persons mixed**: **yo** wins over everybody: **Tú y yo sabemos. Tú y él saben** (in Spain: **sabéis**).

**Two abstract subjects after the verb**: the nearest rules: **Me gusta el campo y su olor. Hace falta tiempo y paciencia.**

**Two infinitives, one idea**: **Sembrar y regar cansa.**

**Two nouns, one adjective after them**: masculine plural if they're mixed: **ovejas y perros blancos**. Before them, it agrees with the nearest: **con mucha fuerza y valor**.

**La mayoría de los campesinos trabaja / trabajan**: both.

**Ustedes los mexicanos son…, los mexicanos somos…**: the verb tells who is included.

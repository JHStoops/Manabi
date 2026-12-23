---
key: ru:grammar:mne-dative-adj
level: A2
pattern: на́шему официа́нту, но́вой сосе́дке
meaning: adjectives in the dative
themes:
  - adjectives
  - cases
formation:
  - wordType: masculine, neuter
    form: -ому, -ему
    example: но́вому сосе́ду
  - wordType: feminine
    form: -ой, -ей
    example: но́вой сосе́дке
  - wordType: my, our
    form: моему́, на́шему; мое́й, на́шей
    example: моему́ бра́ту
  - wordType: this
    form: э́тому, э́той
    example: э́тому официа́нту
detection:
  - - pos:
        - adjective
        - dative
    - pos:
        - noun
        - dative
  - - pos:
        - determiner
        - dative
    - pos:
        - noun
        - dative
---

The dative is the case of the person who gets something. Its adjectives end in:

- **-ому** (soft **-ему**) for masculine and neuter: **но́вому сосе́ду, хоро́шему дру́гу**
- **-ой** (soft **-ей**) for feminine: **но́вой сосе́дке, хоро́шей подру́ге**

The feminine ending is the same as in the genitive, so only the noun shows the difference: **для но́вой сосе́дки**, but **но́вой сосе́дке**.

- Официа́нт дал меню́ **моему́ бра́ту**. The waiter gave the menu to my brother.
- **Э́той де́вушке** нра́вится десе́рт. This girl likes the dessert.
- Мы идём к **ста́рому дру́гу**. We are going to an old friend's.

Use it after **к** and **по** too: **по ста́рой у́лице** (along an old street).

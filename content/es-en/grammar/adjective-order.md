---
key: es:grammar:adjective-order
level: B2
pattern: una vieja casa blanca
meaning: several adjectives together
themes:
  - adjectives
  - style
  - nouns
formation:
  - wordType: 'the closest: type, origin'
    form: noun + type
    example: una falda escocesa
  - wordType: then color, shape, size
    form: noun + type + color
    example: una falda escocesa roja
  - wordType: opinion or known quality first
    form: adjective + noun + adjective
    example: una bonita falda roja
  - wordType: two of the same kind
    form: noun + a y b
    example: una falda corta y elegante
  - wordType: a list
    form: a, b y c
    example: larga, negra y barata
  - wordType: numbers and otro, primer, mejor
    form: before everything
    example: otras dos faldas rojas
detection:
  - - pos:
        - adjective
    - pos:
        - noun
    - pos:
        - adjective
  - - pos:
        - noun
    - pos:
        - adjective
    - pos:
        - adjective
  - - pos:
        - noun
    - pos:
        - adjective
    - surface: y
    - pos:
        - adjective
related:
  - es:grammar:adjective-position
  - es:grammar:gran-grande
  - es:grammar:adjective-position-change
---

English piles its adjectives up in front: "a beautiful old white wooden house". Spanish spreads them around the noun.

**1. The one that says what kind it is stays closest, after the noun.** una camisa **vaquera** (a denim shirt), ropa **interior**, un vestido **japonés**.

**2. The next one follows it, with no comma and no y.** una camisa vaquera **azul**, ropa interior **blanca**.

**3. One that gives your feeling can go in front.** una **preciosa** camisa vaquera azul.

**4. If two are of the same kind, join them with y.** un pelo **largo y rizado**. Not **un pelo largo rizado**.

English "blue denim shirt" is the mirror image: **camisa vaquera azul**. Read it from the noun outward, in both languages: the type is nearest.

**Otro, dos, primero, mejor** stand before all: **otras dos camisas; los dos primeros días; el mejor traje negro**. Note: **otros dos**, "two others", with **otro** first.

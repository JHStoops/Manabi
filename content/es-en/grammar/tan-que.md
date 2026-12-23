---
key: es:grammar:tan-que
level: B1
pattern: tan caro que
meaning: so … that
themes:
  - comparison
  - connecting
formation:
  - wordType: so + adjective, adverb + that
    form: tan… que + indicative
    example: tan caro que no lo compré
  - wordType: so much, many + noun + that
    form: tanto, tanta, tantos, tantas… que
    example: tanta gente que
  - wordType: so much that
    form: verb + tanto que
    example: Comí tanto que…
  - wordType: such a … that
    form: un + noun + tan + adjective + que
    example: un traje tan caro que
  - wordType: in such a way that
    form: de tal manera que, así que
    example: de tal manera que
detection:
  - - surface: tan
    - pos:
        - adjective
    - surface: que
  - - surface: tan
    - pos:
        - adverb
    - surface: que
  - - base: tanto
    - pos:
        - noun
    - surface: que
  - - surface: tanto
    - surface: que
related:
  - es:grammar:tan-como
  - es:grammar:tanto-como
  - es:grammar:superlative-isimo
---

This gives a result: something is **so** much that something happens.

- La falda era **tan** estrecha **que** no podía sentarme. The skirt was so tight that I couldn't sit down.
- Había **tanta** gente **que** no entramos. There were so many people that we didn't go in.
- Gastó **tanto que** se quedó sin dinero. He spent so much that he was left with no money.

The verb is in the indicative: the result is real.

**Tan** goes with adjectives and adverbs and never changes. **Tanto** agrees with its noun: **tantos zapatos, tantas rebajas**. With a verb it is always **tanto**.

Do not mix up:

- tan caro **como**: **as** expensive **as**
- tan caro **que**: **so** expensive **that**

English often leaves out "that". Spanish keeps **que**.

"Such a" turns round: **una corbata tan fea que…**, "such an ugly tie that…"

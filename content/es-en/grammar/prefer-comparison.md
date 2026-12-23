---
key: es:grammar:prefer-comparison
level: A2
pattern: prefiero el mar a la montaña
meaning: preferring one thing to another
themes:
  - comparison
  - verbs
  - connecting
formation:
  - wordType: things
    form: preferir A a B
    example: Prefiero el campo a la ciudad.
  - wordType: actions
    form: preferir + infinitive + a + infinitive
    example: Prefiero caminar a correr.
  - wordType: rather than
    form: más que, en vez de + infinitive
    example: Camino en vez de correr.
  - wordType: better not
    form: prefiero no + infinitive
    example: Prefiero no ir.
  - wordType: asking
    form: ¿Prefieres A o B?
    example: ¿Prefieres té o café?
detection:
  - - base: preferir
      pos:
        - verb
    - surface: a
  - - base: preferir
      pos:
        - verb
    - surface: al
related:
  - es:grammar:querer-infinitive
  - es:grammar:comparison-mas-que
  - es:grammar:gustar
---

To put two things side by side, use **preferir … a …**. English says "to", or "more than"; Spanish does not use **que** here.

- Prefiero el mar a la montaña. I prefer the sea to the mountains.
- Preferimos el tren al avión. We prefer the train to the plane.

Remember that **a + el** is **al**.

With actions, both are infinitives: **Prefiero caminar a esperar el autobús**, "I'd rather walk than wait for the bus".

When you say what you prefer in general, keep the article: **Prefiero el café al té**. In a quick question at the table, there is none: **¿Prefieres té o café?**

**En vez de** is "instead of", and it takes an infinitive or a noun: **Fuimos al lago en vez de ir a la playa**.

"I'd rather not" is **Prefiero no** and an infinitive, or only **Prefiero que no**.

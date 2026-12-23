---
key: es:grammar:cualquiera-que
level: B1
pattern: cualquiera que, lo que sea
meaning: whichever, whatever it is
themes:
  - subjunctive
  - pronouns
  - connecting
formation:
  - wordType: any one
    form: cualquiera
    example: Dame cualquiera.
  - wordType: whichever, whoever
    form: cualquiera que + subjunctive
    example: cualquiera que elijas
  - wordType: whatever, no matter what
    form: lo que sea, cuando sea, donde sea
    example: Come lo que sea.
  - wordType: whatever you say
    form: digas lo que digas
    example: digas lo que digas
  - wordType: however + adjective
    form: por + adjective + que + subjunctive
    example: por caro que sea
  - wordType: before a noun
    form: cualquier + noun
    example: cualquier día
detection:
  - - surface: cualquiera
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: lo
    - surface: que
    - surface: sea
  - - surface: cualquiera
related:
  - es:grammar:indefinite-cualquier
  - es:grammar:donde-como-quieras
  - es:grammar:sea-lo-que-sea
---

You know **cualquier** before a noun: **cualquier talla**, "any size". Without the noun, it gets its **-a** back: **—¿Cuál quieres? —Cualquiera**.

Add **que** and the subjunctive, and you get "whichever, whoever":

- Cualquiera que elijas te quedará bien. Whichever you choose will look good on you.
- Cualquiera que sea el precio, lo compro. Whatever the price, I'll buy it.

A shorter family uses only **sea**:

- lo que sea: whatever, anything. Haría lo que sea por ti. I'd do anything for you.
- donde sea, cuando sea: anywhere, any time
- quien sea: anybody at all

**Por… que** is "however": **Por barato que sea, no lo necesito**, "However cheap it is, I don't need it".

Be careful: **un cualquiera** with an article is an insult, "a nobody".

---
key: es:grammar:ordering
level: A1
pattern: quiero, me trae…, por favor
meaning: ordering politely
themes:
  - verbs
  - style
formation:
  - wordType: what you want
    form: Quiero…, Para mí…
    example: Quiero la sopa, por favor.
  - wordType: bring me
    form: ¿Me trae…?
    example: ¿Me trae el menú?
  - wordType: may I have
    form: ¿Me da…?
    example: ¿Me da un vaso de agua?
  - wordType: the bill
    form: La cuenta, por favor.
    example: ¿Nos trae la cuenta, por favor?
detection:
  - - base: me
    - base: traer
  - - base: nos
    - base: traer
  - - base: me
    - base: dar
  - - surface: para
    - surface: mí
related:
  - es:grammar:stem-i
  - es:grammar:poder-infinitive
---

In a restaurant you can say **Quiero una sopa, por favor**. **Por favor** makes it polite. To order after someone else, **Para mí, una sopa** is very common too.

To ask for something, Spanish likes a simple question in the present: **¿Me trae el menú?** Word for word it is "Do you bring me the menu?", but it sounds like "Could you bring me the menu?"

- ¿Me trae más pan, por favor? Could you bring me some more bread, please?
- ¿Nos trae dos cafés? Could you bring us two coffees?
- ¿Me da una botella de agua? Could I have a bottle of water?

**Me** (to me) and **nos** (to us) go before the verb. Use the **usted** form with a waiter you do not know: **trae**, not **traes**.

You will also hear **Quisiera…**, "I would like…". Learn it as a set phrase.

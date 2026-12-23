---
key: es:grammar:dejar-participle
level: B2
pattern: lo dejé hecho, dejó dicho que
meaning: leaving something done
themes:
  - verbs
  - past
  - style
formation:
  - wordType: leave something done
    form: dejar + participle + thing
    example: Dejé pagada la luz.
  - wordType: agrees with the thing
    form: -o, -a, -os, -as
    example: Dejó hechas las camas.
  - wordType: leave word that
    form: dejar dicho, escrito que
    example: Dejó dicho que…
  - wordType: it was left…
    form: quedar(se) + participle
    example: Quedó roto.
  - wordType: agreed that
    form: quedar en + infinitive, en que
    example: Quedamos en vernos.
  - wordType: 'compare: ready, so far'
    form: tener, llevar + participle
    example: Tengo hechas las camas.
detection:
  - - base: dejar
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - base: quedar
      pos:
        - verb
    - pos:
        - verb
        - participle
  - - surface: quedar
    - surface: en
related:
  - es:grammar:llevar-participle
  - es:grammar:estar-passive
  - es:grammar:perifrasis-b2
---

Before you go on holiday you leave things done: the beds made, the bills paid. In Spanish that is exactly **dejar** + participle.

- **Dejé hechas** las camas. I left the beds made.
- **Deja cerrado** el trastero, por favor. Leave the storage room locked, please.

The participle agrees with the thing, and either may come first: **Dejé las camas hechas**.

**Dejar dicho** is for messages: **Dejó dicho que volvería tarde**. She left word that she'd be back late.

Seen from the thing itself, the verb is **quedar**: **La casa quedó destruida**, "The house was left destroyed"; **La mesa quedó muy bonita**, "The table turned out very nice".

Four pictures of the same table:

- **He puesto** la mesa. I've done it.
- **Tengo puesta** la mesa. It's ready.
- **Dejé puesta** la mesa. I did it and left.
- La mesa **está puesta**. That's how it is.

And **quedar en** means "to agree to": **Quedamos en vernos** a las seis.

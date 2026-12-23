---
key: es:grammar:emphatic-order
level: C1
pattern: cansado no estoy
meaning: moving what matters to the front
themes:
  - style
  - negation
  - pronouns
  - adjectives
formation:
  - wordType: adjective first
    form: adjective + verb
    example: Cansado no estoy.
  - wordType: infinitive first
    form: verb, + same verb
    example: Comer, come bien.
  - wordType: 'thing first: contrast, no pronoun'
    form: dinero, not
    example: DINERO quiero, no consejos.
  - wordType: 'thing first: topic, with pronoun'
    form: la dosis la…
    example: La dosis la decide ella.
  - wordType: sí, sí que
    form: sí (que) + verb
    example: Yo sí que lo sé.
  - wordType: how… I am!
    form: con lo + adjective, adverb + que
    example: con lo cansado que estoy
  - wordType: quantity first
    form: mucho, poco, nada + verb
    example: Poco puedo hacer.
detection:
  - - surface: sí
    - surface: que
    - pos:
        - verb
  - - surface: con
    - surface: lo
    - pos:
        - adjective
    - surface: que
  - - pos:
        - adjective
    - surface: no
    - base: estar
related:
  - es:grammar:pronoun-redundant
  - es:grammar:cleft-ser
  - es:grammar:lo-adjective
---

In English you raise your voice; in Spanish you can also move the word.

**What is denied or admitted, in front:** **—¿Estás cansado? —Cansado no estoy; aburrido, sí.** "Tired I'm not…"

**A verb, twice:** **Trabajar, trabaja, pero cobra poco.** "He does work, all right, but he earns little." The infinitive names the subject; the second verb says it.

**Contrast, with stress:** **ANTIBIÓTICOS necesita, no té.** It's antibiotics she needs. No pronoun here. If it is the topic, a pronoun: **Los antibióticos los compré ayer**.

**Sí, sí que**: against what somebody said. **—No me escuchas. —¡Sí que te escucho!** "I AM listening!"

**Con lo + adjective + que**: surprise, regret. **¡Con lo sano que era!** "And he was so healthy!" **Con lo que me costó**, "After all it cost me".

**Quantity**: **Mucho habla, pero poco hace**. "He talks a lot, but does little."

The subject then usually goes after the verb: **Eso lo dice mi médico**.

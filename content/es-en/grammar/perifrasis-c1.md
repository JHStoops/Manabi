---
key: es:grammar:perifrasis-c1
level: C1
pattern: tener previsto, verse obligado a, estar por
meaning: planning to, being forced to
themes:
  - verbs
  - style
  - future
formation:
  - wordType: plan to
    form: tener previsto, pensar + infinitive
    example: Tenemos previsto abrir.
  - wordType: intend to
    form: tener la intención de, proponerse + infinitive
    example: Me propongo cambiar.
  - wordType: be forced to
    form: verse obligado a, no tener más remedio que
    example: Se vio obligada a cerrar.
  - wordType: risk doing; be about to
    form: estar por, estar a punto de + infinitive
    example: están por firmar
  - wordType: happen to; get to
    form: llegar a, dar en + infinitive
    example: Llegó a dudar.
  - wordType: go as far as
    form: llegar a + infinitive
    example: Llegó a insultarme.
detection:
  - - base: tener
      pos:
        - verb
    - surface: previsto
  - - base: ver
      pos:
        - verb
    - surface: obligado
  - - base: ver
      pos:
        - verb
    - surface: obligada
  - - surface: más
    - surface: remedio
related:
  - es:grammar:perifrasis-b2
  - es:grammar:haber-de
  - es:grammar:estar-a-punto
---

In a company nobody just "will do" things. There are plans, intentions, and circumstances.

**Plans:** **Tenemos previsto abrir** una segunda oficina. We plan to open a second office. **Previsto** does not change before an infinitive. With a noun it agrees: **Tenemos prevista una reunión**.

**Intentions:** **Tengo la intención de** dimitir. **Me propongo** mejorar el servicio. **Pienso** quedarme.

**Pressure:** **Nos vimos obligados a** despedir a dos personas. We were forced to lay off two people. (**obligado** agrees) **No tuvimos más remedio que** aceptar. We had no choice but to accept.

**Nearly there:** **Están por firmar**, "They're about to sign".

**Too far:** **llegar a** + infinitive shows an extreme: **Llegó a pensar que todos lo odiaban**. "He even came to think that everybody hated him."

**Verse** shows how somebody ends up through no choice of their own: **Se vio en la calle**, "He found himself on the street".

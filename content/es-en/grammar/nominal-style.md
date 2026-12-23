---
key: es:grammar:nominal-style
level: C1
pattern: la detención de, su puesta en marcha
meaning: nouns where speech uses verbs
themes:
  - nouns
  - style
  - connecting
formation:
  - wordType: verb → noun
    form: detener → la detención, llegar → la llegada
    example: la detención del ladrón
  - wordType: who did it
    form: por parte de, por
    example: la compra por parte del banco
  - wordType: su + noun
    form: su llegada, su muerte
    example: tras su detención
  - wordType: verb + noun
    form: proceder a, efectuar, llevar a cabo + noun
    example: llevar a cabo una inspección
  - wordType: participle → noun phrase
    form: puesta en, toma de, entrada en
    example: la entrada en vigor
  - wordType: clearer version
    form: go back to the verb
    example: Detuvieron al ladrón.
detection:
  - - surface: la
    - pos:
        - noun
    - surface: de
  - - surface: por
    - surface: parte
    - surface: de
  - - surface: llevar
    - surface: a
    - surface: cabo
related:
  - es:grammar:suffix-cion-dad
  - es:grammar:collocations-c1
---

Speech tells with verbs: **Ayer detuvieron al ladrón**. A report packs the same event into a noun: **La detención del ladrón se produjo ayer**.

It helps, because a noun can then be the subject of something else: **La detención del alcalde provocó protestas.** "The arrest of the mayor caused protests."

**Endings**: **-ción, -sión** (condenar → la condena is an exception), **-miento, -da, -o, -aje**: la acusación, el nombramiento, la llegada, el robo.

**Who and whom?** The person who suffers takes **de**; the doer **por parte de**: **la venta de la casa por parte del banco**, "the sale of the house by the bank".

**Su** may be either: **su acusación**, "his accusation", made or received.

**Set phrases**: **la puesta en marcha** (start-up), **la toma de posesión** (taking office), **la entrada en vigor** (coming into force).

**Too many in one sentence make a wall**: _la realización de la verificación de la documentación_. Say **verificar los documentos**.

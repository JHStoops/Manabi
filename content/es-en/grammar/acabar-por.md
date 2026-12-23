---
key: es:grammar:acabar-por
level: B1
pattern: acabé por dejarlo
meaning: ending up doing something
themes:
  - verbs
  - past
formation:
  - wordType: end up, after all
    form: acabar, terminar + gerund
    example: Acabé llorando.
  - wordType: the same, more formal
    form: acabar por + infinitive
    example: Acabé por aceptar.
  - wordType: finish
    form: acabar, terminar de + infinitive
    example: Terminé de leer.
  - wordType: have just
    form: acabar de (present, imperfect) + infinitive
    example: Acabo de llegar.
  - wordType: not quite
    form: no acabar de + infinitive
    example: No acabo de entenderlo.
  - wordType: burst out, set to
    form: echarse a, ponerse a + infinitive
    example: Se echó a reír.
detection:
  - - base: acabar
      pos:
        - verb
    - surface: por
    - pos:
        - verb
        - infinitive
  - - base: acabar
      pos:
        - verb
    - pos:
        - verb
        - gerund
  - - base: terminar
      pos:
        - verb
    - pos:
        - verb
        - gerund
  - - base: echar
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:acabar-de
  - es:grammar:periphrasis-empezar-a
  - es:grammar:seguir-gerund-more
---

One small word after **acabar** changes everything.

- Acabé **de** estudiar a las diez. I finished studying at ten.
- Acabo **de** estudiar. I have just been studying.
- Acabé **estudiando** Filología. I ended up studying languages.
- Acabé **por** dejar la carrera. In the end I gave up my degree.

**Acabar** + gerund and **acabar por** + infinitive tell how a story ended, often not as planned. **Terminar** does the same: **Terminamos cenando en su casa**.

**No acabar de** is "not quite": **No acabo de entender la pregunta**, "I don't quite understand the question".

How does an action start? **Ponerse a** and **echarse a** are quicker than **empezar a**: **Se puso a estudiar**, "She got down to studying"; **Se echó a llorar**, "He burst into tears". **Echarse a** goes only with a few verbs: **reír, llorar, correr, temblar**.

---
key: es:grammar:subjunctive-stem
level: B1
pattern: pida, duerma, cuente
meaning: stem changes in the subjunctive
themes:
  - subjunctive
  - verbs
formation:
  - wordType: e → ie, -ar and -er
    form: cierre, cierres, cierre, cerremos, cierren
    example: que cierre
  - wordType: o → ue, -ar and -er
    form: cuente, cuentes, cuente, contemos, cuenten
    example: que cuente
  - wordType: 'e → i, -ir: all persons'
    form: pida, pidas, pida, pidamos, pidan
    example: que pidamos
  - wordType: '-ir with ie or ue: i or u in nosotros'
    form: sienta, sintamos; duerma, durmamos
    example: que durmamos
  - wordType: jugar
    form: juegue, juguemos
    example: que juegue
detection:
  - - surface: que
    - base: pedir
      pos:
        - verb
        - subjunctive
  - - surface: que
    - base: dormir
      pos:
        - verb
        - subjunctive
  - - surface: que
    - base: contar
      pos:
        - verb
        - subjunctive
related:
  - es:grammar:stem-ie
  - es:grammar:stem-ue
  - es:grammar:stem-i
  - es:grammar:present-subjunctive
---

Verbs that change their stem in the present change it in the subjunctive too, in the same persons.

- cierro, cerramos → **cierre, cerremos**
- cuento, contamos → **cuente, contemos**

So with **-ar** and **-er** verbs, **nosotros** stays without the change: **queramos, podamos**.

The **-ir** verbs are different. Those with **e → i** keep the **i** in every person: **pida, pidamos; sirva, sirvamos; repita, repitamos**.

And those with **ie** or **ue** take a small **i** or **u** in **nosotros**:

- **me sienta, nos sintamos**
- **duerma, durmamos**

- Espero que duermas bien. I hope you sleep well.
- Quiere que le pidamos perdón. She wants us to say sorry to her.
- Ojalá se diviertan. I hope they have fun.

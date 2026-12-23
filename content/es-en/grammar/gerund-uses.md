---
key: es:grammar:gerund-uses
level: B2
pattern: salió corriendo, siendo así
meaning: what the gerund can do
themes:
  - verbs
  - style
formation:
  - wordType: how
    form: verb + gerund
    example: Salió corriendo.
  - wordType: by doing
    form: gerund
    example: Lo arreglé reiniciando.
  - wordType: while
    form: gerund
    example: Me caí bajando la escalera.
  - wordType: since, as
    form: siendo, teniendo, sabiendo
    example: siendo así
  - wordType: see, hear, find somebody doing
    form: ver, oír, encontrar + person + gerund
    example: La vi llorando.
  - wordType: having done
    form: habiendo + participle
    example: habiendo terminado
detection:
  - - pos:
        - verb
        - gerund
  - - surface: habiendo
    - pos:
        - verb
        - participle
  - - surface: siendo
related:
  - es:grammar:gerund-errors
  - es:grammar:gerund-while
  - es:grammar:al-gerund-condition
  - es:grammar:gerund-vs-participle
---

The gerund says how, when or why the main thing happens. Its subject is normally the subject of the sentence.

- **Salió corriendo.** She ran out. (how)
- **Lo arreglé apagando** el servidor. I fixed it by turning off the server. (by what means)
- **Se quedó dormido escribiendo** un correo. He fell asleep while writing an email. (when)
- **Siendo** tan tarde, no llamaré. As it's so late, I won't call. (why)

"Run out, limp in, drive across": English puts the **way** in the verb and the **direction** in a small word. Spanish does the contrary: **salir corriendo, entrar cojeando, cruzar nadando**.

With **ver, oír, encontrar, imaginar**, the gerund speaks of the other person: **La encontré llorando**, "I found her crying".

**Habiendo** + participle is formal: **Habiendo leído el contrato, firmó**. "Having read…"

Pronouns stick to the end, with an accent: **diciéndomelo, mirándola**.

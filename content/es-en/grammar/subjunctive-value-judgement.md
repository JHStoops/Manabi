---
key: es:grammar:subjunctive-value-judgement
level: B2
pattern: me parece bien que, es una pena que
meaning: judging what others do
themes:
  - subjunctive
  - feelings
  - style
formation:
  - wordType: it's good, bad, odd, logical
    form: es / me parece / veo / encuentro + bien, raro… que + subjunctive
    example: veo lógico que quiera
  - wordType: it's a pity, a shame, a scandal
    form: es una pena, una vergüenza que
    example: es una vergüenza que grite
  - wordType: how good, odd that
    form: qué bien, qué raro, qué pena que
    example: ¡Qué raro que no llame!
  - wordType: it's normal for them to
    form: es normal, natural que
    example: es normal que llore
  - wordType: it already happened
    form: que haya; que -ra
    example: es una pena que se fuera
  - wordType: 'not a judgement: only a fact'
    form: me parece que, veo que + indicative
    example: veo que quiere
detection:
  - - surface: pena
    - surface: que
    - pos:
        - verb
  - - surface: normal
    - surface: que
    - pos:
        - verb
  - - surface: parece
    - surface: bien
    - surface: que
  - - surface: raro
    - surface: que
    - pos:
        - verb
related:
  - es:grammar:opinion-phrases-b1
  - es:grammar:subjunctive-emotion
  - es:grammar:el-hecho-de-que
  - es:grammar:perfect-subjunctive
---

When we talk about how other people bring up their children, we judge. And judging takes the **subjunctive**, even when what we judge is a plain fact.

- **Es normal que** un adolescente **discuta**. It's normal for a teenager to argue.
- **Me parece mal que** lo **castiguen** por eso. I think it's wrong to punish him for that.
- **Es una pena que** no se **hablen**. It's a shame that they don't talk.
- **¡Qué raro que** no **haya llamado**! How odd that he hasn't called!

**Encontrar** and **ver** judge too: **Encuentro absurdo que tengan que pagar**.

Look at the pair:

- **Veo que** estudia. I can see that she studies. (a fact)
- **Veo bien que** estudie. I think it's good that she studies. (a judgement)

General judgement, with no person: infinitive. **Es normal discutir.**

If it was in the past: **Me pareció raro que no llamara**. **Era lógico que se enojara**.

---
key: es:grammar:polite-conditional
level: A2
pattern: me gustaría, podría
meaning: asking politely
themes:
  - conditions
  - questions
formation:
  - wordType: I would like
    form: me gustaría + infinitive
    example: Me gustaría solicitar el puesto.
  - wordType: could you…? (to a friend)
    form: ¿podrías + infinitive?
    example: ¿Podrías ayudarme?
  - wordType: could you…? (polite)
    form: ¿podría + infinitive?
    example: ¿Podría esperar un momento?
  - wordType: would you mind…?
    form: ¿te / le importaría + infinitive?
    example: ¿Le importaría cerrar la puerta?
detection:
  - - surface: gustaría
  - - surface: gustarían
  - - surface: podría
    - pos:
        - verb
        - infinitive
  - - surface: podrías
    - pos:
        - verb
        - infinitive
  - - surface: podrían
    - pos:
        - verb
        - infinitive
  - - surface: importaría
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:conditional
  - es:grammar:gustar-infinitive
  - es:grammar:ordering
---

The conditional makes a wish or a request softer, as "would" and "could" do in English.

- Me gustaría hablar con la gerente. I would like to speak with the manager.
- ¿Podría enviarme el contrato? Could you send me the contract?
- ¿Te importaría esperar? Would you mind waiting?

**Me gustaría** works like **me gusta**. Change only the little word: **te gustaría, le gustaría, nos gustaría**. After it comes the infinitive. With things in the plural, use **me gustarían**.

**Podría** is the conditional of **poder**; the **e** goes, as in **podré**.

English "could" has two meanings. **¿Podrías venir?** asks for something now or later. For the past, "I could not sleep", use **pude** or **podía**.

Compare **Quiero un café** (direct), **¿Me trae un café, por favor?** (normal in a restaurant) and **Me gustaría un café** (polite).

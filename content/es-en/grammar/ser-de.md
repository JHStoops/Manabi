---
key: es:grammar:ser-de
level: A1
pattern: ser de + place
meaning: to be from
themes:
  - ser and estar
  - place
formation:
  - wordType: ser
    form: de + place
    example: Soy de México.
  - wordType: question
    form: ¿De dónde…?
    example: ¿De dónde eres?
detection:
  - - base: ser
      pos:
        - verb
    - surface: de
  - - surface: de
    - surface: dónde
---

**De** means "from" (and "of"). To say where you are from, use **ser de** and the place: **Soy de México**.

To ask, put **de** first: **¿De dónde eres?** English can leave "from" to the end of the question, Spanish cannot.

- ¿De dónde eres? Where are you from?
- Soy de Colombia. I am from Colombia.
- Ana es de Chile. Ana is from Chile.
- ¿De qué ciudad son ustedes? What city are you from?

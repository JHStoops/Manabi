---
key: es:grammar:tener-age
level: A1
pattern: tener + años
meaning: saying how old you are
themes:
  - verbs
  - numbers
formation:
  - wordType: age
    form: tener + number + años
    example: Tengo treinta años.
  - wordType: question
    form: ¿Cuántos años…?
    example: ¿Cuántos años tienes?
detection:
  - - base: tener
    - pos:
        - number
    - surface: años
---

In Spanish you do not **are** an age, you **have** years: **Tengo veinte años**, "I am twenty (years old)". The word **años** stays: **Tengo veinte** alone is a short answer only.

- ¿Cuántos años tienes? How old are you?
- Tengo treinta y dos años. I am thirty-two.
- Mi hijo tiene un año. My son is one.
- Ana es mayor. Ana is older.

From 31 on, join the tens and the ones with **y**: **treinta y uno, cuarenta y cinco, noventa y nueve**. Before **años**, **uno** becomes **un**: **treinta y un años**. **Cien** is 100.

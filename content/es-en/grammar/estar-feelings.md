---
key: es:grammar:estar-feelings
level: A1
pattern: estoy bien, está cansado
meaning: how someone feels
themes:
  - feelings
  - ser and estar
formation:
  - wordType: question
    form: ¿Cómo está?
    example: ¿Cómo estás?
  - wordType: answer
    form: estar + adjective or bien, mal
    example: Estoy cansada.
detection:
  - - base: estar
    - pos:
        - adjective
  - - base: estar
    - surface: bien
  - - base: estar
    - surface: mal
---

For how someone feels at the moment, use **estar**: **Estoy cansado**, "I am tired". The adjective agrees with the person: a woman says **Estoy cansada**.

- ¿Cómo estás? Muy bien, ¿y tú? How are you? Very well, and you?
- Mis padres están preocupados. My parents are worried.
- La tienda está cerrada hoy. The store is closed today.

**Bien** and **mal** do not change: **Estamos bien**. Use them, not **bueno** and **malo**, to say how you are.

**¿Cómo estás?** asks how you feel. **¿Cómo eres?** asks what you are like.

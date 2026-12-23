---
key: es:grammar:infinitive-exclamation
level: C2
pattern: ¡haberlo dicho!, ¿yo mentir?
meaning: the infinitive that protests
themes:
  - verbs
  - style
  - feelings
  - commands
formation:
  - wordType: you should have…!
    form: (haber) + participle, reproach
    example: ¡Haberlo dicho!
  - wordType: me, do that? never!
    form: ¿subject + infinitive?
    example: ¿Yo mentir? ¡Jamás!
  - wordType: to think that…
    form: (y) pensar que + indicative
    example: ¡Y pensar que te creí!
  - wordType: a wish, a dream
    form: infinitive alone
    example: ¡Ay, volver a empezar!
  - wordType: come on, all of you!
    form: a + infinitive
    example: ¡A dormir!
  - wordType: what for? why? where?
    form: para qué, por qué, dónde + infinitive
    example: ¿Para qué insistir?
  - wordType: signs; not a command to a person
    form: no + infinitive
    example: No tocar.
detection:
  - - surface: pensar
    - surface: que
  - - surface: a
    - pos:
        - verb
        - infinitive
  - - surface: haber
    - pos:
        - verb
        - participle
  - - surface: haberlo
    - pos:
        - verb
        - participle
related:
  - es:grammar:infinitive-c1
  - es:grammar:perfect-modals
  - es:grammar:signs-infinitive
  - es:grammar:haber-infinitive
---

The bare infinitive can carry anger, disbelief and longing, all without a person.

**A reproach about the past**: **¡Haberlo dicho antes!** "You should have said so before!" **¡Haber venido!** "Well, you should have come!" It answers a complaint: **—No me invitaron. —¡Haberlo pedido!**

**Disbelief**: **¿Yo mentir? ¡Jamás!** "Me, lie? Never!" **¿Casarme yo?** The subject stands beside the infinitive.

**To think that…**: **¡Y pensar que le tenía envidia!** "And to think I envied him!"

**Longing**: **¡Ay, dormir una semana entera!** "Oh, to sleep for a whole week!"

**A push**, with **a**: **¡A comer! ¡A callar! ¡A trabajar!** Everyone knows it from home.

**Questions with no answer**: **¿Para qué negarlo?** "Why deny it?" **¿Qué hacer?** "What is to be done?" **¿A quién acudir?** "Who to turn to?"

**Do not** use the plain infinitive as an order to people (_¡Callar!, ¡Venir aquí!_): say **callen, vengan**. On a sign, **No fumar** is fine.

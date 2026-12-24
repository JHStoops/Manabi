---
key: ru:grammar:kuda-gde-pairs
level: B1
pattern: ве́шать на, висе́ть на
meaning: putting things in their place
themes:
  - verbs
  - prepositions
  - cases
formation:
  - wordType: hang up → be hanging
    form: ве́шать, пове́сить куда́ → висе́ть где
    example: на сте́ну, на стене́
  - wordType: lay → lie
    form: класть, положи́ть → лежа́ть
    example: на стол, на столе́
  - wordType: stand → be standing
    form: ста́вить, поста́вить → стоя́ть
    example: в у́гол, в углу́
  - wordType: sit down → sit
    form: сади́ться, сесть → сиде́ть
    example: на стул, на сту́ле
detection:
  - - base: вешать
      pos:
        - verb
  - - base: повесить
      pos:
        - verb
  - - base: висеть
      pos:
        - verb
  - - base: положить
      pos:
        - verb
---

Putting a thing somewhere asks **куда́?** (accusative); being there asks **где?** (prepositional).

- Я **пове́сил** карти́ну **на сте́ну**. → Карти́на **виси́т на стене́**.
- Она́ **положи́ла** тря́пку **в ведро́**. → Тря́пка **лежи́т в ведре́**.
- Поста́вь корзи́ну **в у́гол**! → Корзи́на **стои́т в углу́**.
- Он **сел на стул**. → Он **сиди́т на сту́ле**.

**Из** and **с** take it away again (genitive): **вы́тащить из шка́фа, взять со стола́**.

**Под** and **за** follow the same rule: **под стол** (accusative, where to), **под столо́м** (instrumental, where).

Things that stand up **стоя́т**, flat things **лежа́т**: plates, although flat, **стоя́т** on the table and **лежа́т** in the drawer.

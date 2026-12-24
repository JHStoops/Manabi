---
key: ru:grammar:reported-past
level: A2
pattern: он сказа́л, что придёт
meaning: reporting what somebody said
themes:
  - sentences
  - tenses
  - verbs
formation:
  - wordType: his words
    form: “Я приду́.”
    example: 'Он сказа́л: “Я приду́”.'
  - wordType: reported
    form: сказа́л, что + the same tense
    example: Он сказа́л, что придёт.
  - wordType: present stays present
    form: сказа́л, что + present
    example: Она́ сказа́ла, что боле́ет.
  - wordType: a question
    form: спроси́л, где, когда́, что
    example: Он спроси́л, где я живу́.
detection:
  - - base: сказать
      pos:
        - verb
    - base: что
---

English moves the tense back: "I **will** come" becomes "he said he **would** come". Russian keeps the tense of the words that were really said. Only the person changes.

- “Я **приду́**.” Он сказа́л, что **придёт**. He said that he would come.
- “Я **боле́ю**.” Она́ сказа́ла, что **боле́ет**. She said that she was ill.
- “Я **купи́л** хлеб.” Он сказа́л, что **купи́л** хлеб. He said that he had bought bread.

The same after **ду́мать, знать, ви́деть**: **Я ду́мал, что ты до́ма.** I thought that you were at home. (no verb: it was "at home" then)

A question with a question word keeps it: **Она́ спроси́ла, где я живу́.** She asked where I lived.

The comma before **что, где, когда́** is always there.

If the words were a command, use **что́бы**: **Он сказа́л, что́бы я пришёл.**

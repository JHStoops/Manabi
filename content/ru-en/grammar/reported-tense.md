---
key: ru:grammar:reported-tense
level: B2
pattern: в рома́не говори́тся о
meaning: 'a book says: говорится, рассказывается'
themes:
  - verbs
  - prepositions
formation:
  - wordType: it is about
    form: в + prepositional + говори́тся о + prepositional
    example: в рома́не говори́тся о войне́
  - wordType: the text says
    form: в статье́ ска́зано, напи́сано, что
    example: в статье́ ска́зано, что…
  - wordType: be about a story
    form: речь идёт о + prepositional
    example: речь идёт о любви́
  - wordType: be set in
    form: де́йствие происхо́дит в + prepositional
    example: де́йствие происхо́дит в Москве́
detection:
  - - base: говорить
      pos:
        - verb
  - - base: роман
  - - base: речь
---

A book can't speak, so Russian says **"in the novel it is spoken about"**:

- **В рома́не говори́тся о войне́.** The novel is about war.
- **В статье́ ска́зано, что…** The article says that…
- **В кни́ге речь идёт о дру́жбе.** The book is about friendship. (word for word "the speech goes about")
- **Де́йствие происхо́дит в Москве́.** It is set in Moscow.

Simply: **рома́н о войне́** or **про войну́**: **про** + accusative is the conversational "about".

Books: **рома́н** is a novel, **расска́з** a short story, **поэ́ма** a long poem, **стихи́** poems (plural).

**Том** is a volume, **глава́** a chapter: **в тре́тьей главе́**. **Изда́ть, издава́ть** + accusative: to publish: **Кни́гу изда́ли в Москве́.** The noun is **изда́ние**; the house is **изда́тельство**.

**Сочиня́ть** is to make up stories or music.

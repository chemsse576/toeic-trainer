# TOEIC Trainer — Content authoring guide

Reference: the official ETS "TOEIC Listening and Reading Sample Test" (Form ST-05) was analysed
for format, length, question types and distractor patterns. Everything written here is ORIGINAL
content that follows that format. Never copy sentences, passages or questions from any TOEIC
publication. Never use the names of real companies, products or people.

## Exam structure (current format, since 2018)

| Part | Section | Items | Notes |
|---|---|---|---|
| 1 | Listening | 6 | photo + 4 spoken statements, 1 speaker |
| 2 | Listening | 25 | spoken question/statement + 3 spoken responses |
| 3 | Listening | 39 | 13 conversations x 3 questions, some with 3 speakers, some with a graphic |
| 4 | Listening | 30 | 10 talks x 3 questions, some with a graphic |
| 5 | Reading | 30 | incomplete sentences, 4 choices |
| 6 | Reading | 16 | 4 texts x 4 blanks (one blank is a whole sentence) |
| 7 | Reading | 54 | 10 single passages (29 q), 2 double passages (10 q), 3 triple passages (15 q) |

Listening ~45 min, Reading 75 min.

## Levels

- 400: short sentences, high-frequency vocabulary, basic grammar, explicit answers, obvious distractors.
- 600: standard business English, moderate paraphrase, one plausible distractor.
- 800: longer passages, paraphrase everywhere, inference, two plausible distractors.
- 900: nuanced vocabulary, idioms, implied meaning, dense texts, subtle distractors.

Difficulty of the official sample is roughly 600–800. Match it for levels 600 and 800.

## Style rules (from the official sample)

- Workplace / everyday-business contexts: offices, HR, travel, retail, restaurants, real estate,
  manufacturing, finance, marketing, technology, events, health, transport, community notices.
- Diverse invented names (Nawzad, Obi, Comeau, Pak, Benavidez, Ghorbani, Otani, Annesly, Phan...).
- Correct answers are PARAPHRASES of the passage, never word-for-word copies.
- Distractors reuse words from the passage/audio in a wrong meaning, or are plausible but unsupported.
- Choices are parallel in form and similar in length. Exactly ONE defensible answer.
- American spelling. Numbers, dates, prices and times appear often (they feed detail questions).
- Explanations ("explanation") and traps ("trap") are written in FRENCH, concise (1–3 sentences),
  stating the rule / evidence and why the tempting distractor is wrong. Address the learner as "tu".

### Part 1 (written by the lead, needs images)
Four statements, present continuous or present simple / passive ("A woman is...", "Some chairs have been stacked...").
Distractors: wrong action with right object, right action with wrong object, sound-alike words, object not in the picture.

### Part 2
Question or statement (wh-question, yes/no, tag, choice "or", suggestion, request, negative question,
statement needing a reaction). Exactly THREE responses. The best response is often INDIRECT
("Are you driving to the meeting?" → "Oh, would you like a ride?").
Distractors: same-sound or repeated word ("fax" → "I'll send a fax"), answer to a different wh-word
("Where" → "By Wednesday"), yes/no to a wh-question, wrong tense.
Length: question 5–12 words, responses 3–10 words.

### Part 3
Conversation of 4–8 turns, 80–120 words, 2 speakers (M/W) or 3 speakers (e.g. M1, W1, M2).
Each speaker line: {"speaker":"M1"|"M2"|"W1"|"W2","text":"..."}.
About 1 in 5 conversations has a `graphic` (simple table: a list, schedule, price list, floor plan as
table) with a "Look at the graphic." question.
Questions (3): 1 overview (Where do the speakers work? / What is the conversation mainly about? /
Why is the woman calling?), 1 detail (What problem does the man mention?), 1 next action / offer /
intent (What will the woman most likely do next? / What does the man offer to do? / Why does the woman
say, "I can't believe it"?). For intent questions the quoted phrase must appear verbatim in the text.

### Part 4
Monologue 90–130 words. Types: telephone message, announcement, advertisement, radio broadcast,
excerpt from a meeting, talk/speech, tour information, podcast intro. About 1 in 5 with a `graphic`.
3 questions: overview (Who most likely is the speaker? / Where is the talk taking place?), detail,
next action / request / intent ("What does the speaker mean when she says, '...'?").

### Part 5
Sentence 12–25 words with ONE blank written as "-------" (seven hyphens, like ETS).
Target grammar (use `tags`): word-form, verb-tense, subject-verb-agreement, prepositions,
conjunctions (conjunction vs preposition: although/despite), pronouns (who/whose/those),
relative-clauses, vocabulary (4 same-part-of-speech words), comparatives, gerund-infinitive, modals,
passive, articles-quantifiers, adverbs.
Distribution per level: ~35% word-form/adverb, 20% vocabulary, 15% prepositions/conjunctions,
10% verb forms (tense/agreement/passive), 10% pronouns/relatives, 10% other.

### Part 6
Text of 90–140 words (e-mail, memo, notice, letter, article, advertisement, information) with
exactly FOUR blanks written as "[1]", "[2]", "[3]", "[4]" in `text` (each on its own position in the
flow). Three blanks are word/phrase level (word-form, vocabulary, connector like "At the same time",
verb form), ONE blank is a full-sentence insertion (tag "sentence-insertion"), with 4 full-sentence choices.
`questions` has exactly 4 entries, in blank order.

### Part 7
Single passages: advertisement, article, notice/information, text message chain, e-mail, memo,
letter, web page, schedule, invoice/receipt, review, form, job posting. 2–4 questions each.
Double passages: 2 related texts (e.g. advertisement + e-mail), 5 questions, at least 2 need BOTH texts.
Triple passages: 3 related texts (e.g. advertisement + online cart + e-mail), 5 questions,
at least 2 cross-reference.
Question types (use `qtype`): main-idea (purpose), detail, inference ("What is suggested about..."),
not-mentioned ("What is NOT a stated requirement..."), vocabulary-in-context ("The word 'top' in
paragraph 1, line 2, is closest in meaning to"), sentence-insertion (text contains markers
"— [1] —" ... "— [4] —", stem quotes the sentence), intent ("At 12:15, what does Mr. Otani mean when
he writes, 'Sure thing'?"), cross-reference.
Text message chains: `text` lines like "Mei Otani (12:15) Sure thing. I'll wait by the door."
Passage lengths: single 60–220 words; double/triple each 70–160 words.

## JSON schema

Every file: `{ "items": [ ... ] }`. All strings UTF-8, straight quotes inside strings must be escaped.

### Single-question item (parts 1, 2, 5)
```json
{
  "id": "p5-prac-001",
  "part": 5,
  "level": 600,
  "pool": "practice",
  "tags": ["word-form"],
  "stem": "Customer reviews indicate that many of the new devices are unnecessarily -------.",
  "choices": ["complication", "complicates", "complicate", "complicated"],
  "answer": 3,
  "explanation": "Après « unnecessarily » (adverbe) et le verbe « are », il faut un adjectif attribut : « complicated ».",
  "trap": "« complicate » ressemble à un adjectif mais c'est un verbe."
}
```
Part 2 additions: `"accent": "US"|"UK"|"AU"|"CA"`, `"speakers": {"q": "W1", "r": "M1"}`,
`"stem"` is the spoken question, `"choices"` has exactly 3 spoken responses. No `tags` needed
beyond a theme; add `"qtype"`: "wh-question"|"yes-no"|"tag"|"choice"|"suggestion"|"request"|"statement"|"negative".
Part 1 additions: `"image": "img/p1-prac-001.jpg"`, `"credit": "..."`, `"accent"`, `"speakers": {"r":"W1"}`,
`"choices"` = the 4 statements, `"stem"` = "Look at the picture marked number N."

### Set item (parts 3, 4, 6, 7)
```json
{
  "id": "p3-prac-001",
  "part": 3,
  "level": 600,
  "pool": "practice",
  "accent": "UK",
  "tags": ["office"],
  "passages": [
    { "type": "conversation",
      "lines": [ {"speaker": "W1", "text": "..."}, {"speaker": "M1", "text": "..."} ] }
  ],
  "graphic": { "title": "Laptop models", "columns": ["Model", "Screen", "Price"], "rows": [["AX-1", "11 in.", "$850"]] },
  "questions": [
    { "id": "p3-prac-001-q1", "qtype": "main-idea", "stem": "Where do the speakers work?",
      "choices": ["At a hotel", "At a department store", "At a restaurant", "At a call center"],
      "answer": 0, "explanation": "...", "trap": "..." }
  ]
}
```
- Part 4: `passages[0].type` = "talk" and `lines` has a single speaker (`"M1"` or `"W1"`), text may be
  split into 2–4 lines of the same speaker for natural pauses. Add `"talkType"`: "telephone message" |
  "announcement" | "advertisement" | "broadcast" | "excerpt from a meeting" | "talk" | "tour information".
- Parts 6/7: `passages[i]` = `{ "type": "e-mail"|"memo"|"notice"|"article"|"advertisement"|"letter"|
  "text message chain"|"web page"|"schedule"|"invoice"|"review"|"form"|"information"|"job posting",
  "heading": "optional title / header block (To:/From:/Subject: lines separated by \n)",
  "text": "body, paragraphs separated by \n\n" }`. No `accent`, no `graphic`.
- `graphic` is optional and only for parts 3 and 4.
- `qtype` values: main-idea, detail, inference, not-mentioned, vocabulary-in-context,
  sentence-insertion, intent, next-action, cross-reference, graphic.

### Theme tags (one or two per item): office, hr, travel, finance, marketing, retail, restaurant,
real-estate, manufacturing, technology, events, health, transport, community, education.
### Grammar tags (parts 5 and 6 only, exactly one per question, put in question-level `tags` for
part 6 and item-level `tags` for part 5): word-form, verb-tense, subject-verb-agreement, prepositions,
conjunctions, pronouns, relative-clauses, vocabulary, comparatives, gerund-infinitive, modals,
passive, articles-quantifiers, adverbs, sentence-insertion, connectors.

### Accent distribution (listening): US 45%, UK 25%, AU 15%, CA 15%.
### Speaker codes: M1, M2 (men), W1, W2 (women). Narrator is automatic.

## Validation
Run `node tools/validate.mjs data/questions/<file>.json` — it must print `OK` with zero errors
before you finish. Fix every reported error.

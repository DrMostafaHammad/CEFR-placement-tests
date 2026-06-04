# CEFR Placement Test Content Schema

This file defines the exact question structure that will be fed into the site after each `.docx` test is converted.

## Recommended `.docx` format

Use one file per level, for example:

- `A1.docx`
- `A2.docx`
- `B1.docx`
- `B2.docx`

Each question should follow this pattern:

```text
1. She ___ to school every day.
Tag: grammar
A. go
B. goes
C. going
D. gone
Answer: B
```

If the question has a special instruction:

```text
Instruction: Choose the best answer.
2. They have lived here ___ 2019.
Tag: grammar
A. for
B. since
C. from
D. by
Answer: B
```

If several questions share a reading passage:

```text
Reading Text:
Sara is a university student. She studies in Cairo and travels by bus every day.

21. Where does Sara study?
Tag: reading
A. At school
B. In Cairo
C. At home
D. In Alexandria
Answer: B
```

## Tag key

Please provide a tag key alongside the test, for example:

```text
grammar = sentence structure and tense control
vocabulary = word meaning and word choice
functional_language = everyday communicative use
numbers_time = numbers, dates, times, prices
reading = reading comprehension
```

Use grouped tags where possible. Broad tags keep the payload lighter and make teacher-side summaries easier to read.

Examples of grouped live tag sets:

- `A1` / `A2`: `grammar`, `vocabulary`, `functional_language`, `numbers_time`
- `B1`: `grammar`, `vocabulary`, `functional_language`, `reading`, `sentence_control`, `communication`
- `B2`: `grammar`, `vocabulary`, `reading`, `sentence_control`, `discourse_register`, `writing`

## Internal site schema

Once converted, each question will be stored like this:

```js
{
  id: "a1-q001",
  type: "mcq",
  number: 1,
  text: "She ___ to school every day.",
  skillTag: "grammar",
  instruction: "Choose the best answer.",
  passage: "",
  options: [
    { value: "A", label: "go" },
    { value: "B", label: "goes" },
    { value: "C", label: "going" },
    { value: "D", label: "gone" }
  ],
  correctAnswer: "B"
}
```

Writing tasks are stored like this:

```js
{
  id: "b2-q120",
  type: "writing",
  number: 120,
  text: "Short Essay Task",
  prompt: "Write 100-150 words. Do you think online lessons can be as effective as classroom lessons? Give your opinion and support it with reasons and examples.",
  skillTag: "writing",
  instruction: "",
  passage: "",
  options: [],
  correctAnswer: "",
  reviewNote: "Teacher assessed",
  minWords: 100,
  maxWords: 150
}
```

## Notes

- `id` will be created during conversion.
- `type` is `mcq` for normal questions and `writing` for the essay task.
- `instruction` is optional.
- `passage` is optional and can be repeated across multiple questions when needed.
- When five consecutive questions share the same `passage`, the UI shows that passage once in a separate reading card above the related questions.
- `skillTag` should always be present, because it powers the weakness analysis in the teacher results.
- The site currently assumes one correct answer per question.
- Four options per question is the preferred format.

## Lean payload shape

Completed submission:

```json
{
  "status": "completed",
  "studentName": "Student Name",
  "level": "A1",
  "submittedAt": "2026-06-04T20:00:00.000Z",
  "score": 72,
  "totalQuestions": 100,
  "percentage": 72,
  "skillBreakdown": {
    "grammar": { "correct": 9, "total": 15, "wrong": 6, "percentage": 60 }
  },
  "answers": [
    { "questionNumber": 1, "skillTag": "grammar", "result": "correct" },
    { "questionNumber": 2, "skillTag": "grammar", "result": "incorrect" }
  ],
  "writingResponse": "",
  "writingWordCount": 0
}
```

Exited submission:

```json
{
  "status": "exited",
  "studentName": "Student Name",
  "level": "A1",
  "submittedAt": "2026-06-04T20:00:00.000Z",
  "answeredCount": 17,
  "score": 11
}
```

## Meaning of `skillBreakdown`

`skillBreakdown` is the automatic summary by tag.

Example:

```json
{
  "grammar": { "correct": 9, "total": 15, "wrong": 6, "percentage": 60 },
  "vocabulary": { "correct": 6, "total": 12, "wrong": 6, "percentage": 50 },
  "functional_language": { "correct": 2, "total": 5, "wrong": 3, "percentage": 40 }
}
```

This is what makes the result diagnostically useful for lesson planning.

# CEFR Placement Tests Project Reference

## Project Goal

Build a static GitHub Pages website called `CEFR placement tests` for English placement testing across four CEFR levels:

- `A1`
- `A2`
- `B1`
- `B2`

The site is intended for students to open from a direct test link or from the homepage, complete a multiple-choice placement test, and receive an automatically marked review page at the end.

The site must remain:

- static
- GitHub Pages friendly
- free to host
- plain `HTML`, `CSS`, and `JavaScript`

## Current Build Status

Implemented locally:

- main homepage
- shared visual system
- direct test pages for `A1`, `A2`, `B1`, `B2`
- full `A1` test imported with 100 questions
- full `A2` test imported with 100 questions
- full `B1` test imported with 100 questions and 2 reading passages
- full `B2` test imported with 120 items, including 2 reading passages and 1 writing task
- student name entry
- sectioned exam flow with 5 questions per section
- previous / next navigation
- exit flow
- finish flow
- automatic scoring
- review page
- grouped weakness summary
- shared reading passage cards rendered once per passage section
- final writing task with textarea and live word count

Not yet implemented:

- Apps Script submission endpoint
- Google Sheets logging
- GitHub repo creation / push
- GitHub Pages deployment

## Core Product Rules

### Student Entry

- A student may arrive from the homepage or from a direct level link.
- Each test begins with a landing screen asking for the student's full name.
- The test should not begin until a full name is entered.

### Test Structure

- `A1`, `A2`, and `B1` are fully multiple-choice.
- `B2` includes a final writing task at question `120`.
- Questions are shown in sections of `5` per page.
- Example:
  - `100` questions = `20` sections
  - `120` questions = `24` sections
- Each section has:
  - `Previous section`
  - `Next section`
  - `Exit exam`
- On section 1, `Previous section` must be disabled.
- On the final section, `Next section` changes to `Finish test`.

### Reading Passage Sections

- If five consecutive questions share the same passage, the passage must be shown once only.
- The passage should appear in its own card above the related questions.
- Current labels:
  - `Reading Passage 1`
  - `Reading Passage 2`
- A short helper line should explain which question numbers are based on that passage.
- The same passage must not be repeated inside each question card.

### Finish Flow

- When the student clicks `Finish test`, a temporary finalizing screen appears.
- That screen currently says `Preparing your results...`
- After finalization, the student sees:
  - total score
  - total questions
  - percentage
  - all questions in review mode
  - their selected answer
  - whether it is correct or incorrect
  - the correct answer for every mistake

### Writing Task Rules

- The final `B2` writing task is shown as a writing prompt with a textarea.
- It includes a live word count.
- Current target range is `100-150` words.
- The writing task is shown to the student in the final review.
- The writing task is not part of the automatic multiple-choice score.
- It should be treated as teacher-assessed in result handling.

### Exit Flow

- If the student exits before finishing, they must not receive marks.
- They must not receive the marked review page.
- They should see only a neutral end state such as `Test closed.`
- Teacher-side result logging for exit attempts should record only an `exited` type submission with minimal data.

## Submission Philosophy

Submission is intentionally postponed until after local A1 testing, but the agreed design is:

- static frontend on GitHub Pages
- automatic silent submission
- no student-facing send button
- no visible upload/progress bar for result submission

Recommended transport:

- `navigator.sendBeacon()` first
- `fetch(..., { keepalive: true })` fallback

Recommended receiver:

- `Google Apps Script`
- logging into `Google Sheets`

## Payload Rules

Payload should stay lean and useful.

Do not include unnecessary timing fields such as:

- `startedAt`
- `durationSeconds`

Keep:

- one submission timestamp only

### Completed Submission Shape

```json
{
  "status": "completed",
  "studentName": "Student Name",
  "level": "A1",
  "submittedAt": "2026-06-05T00:00:00.000Z",
  "score": 72,
  "totalQuestions": 100,
  "percentage": 72,
  "skillBreakdown": {
    "grammar": { "correct": 34, "total": 52, "wrong": 18, "percentage": 65 },
    "vocabulary": { "correct": 18, "total": 24, "wrong": 6, "percentage": 75 },
    "functional_language": { "correct": 10, "total": 12, "wrong": 2, "percentage": 83 },
    "numbers_time": { "correct": 6, "total": 12, "wrong": 6, "percentage": 50 }
  },
  "answers": [
    { "questionNumber": 1, "skillTag": "grammar", "result": "correct" },
    { "questionNumber": 2, "skillTag": "grammar", "result": "incorrect" }
  ],
  "writingResponse": "",
  "writingWordCount": 0
}
```

Notes:

- `totalQuestions` means auto-scored questions only.
- For `B2`, the writing task is excluded from automatic scoring and sent separately.

### Exited Submission Shape

```json
{
  "status": "exited",
  "studentName": "Student Name",
  "level": "A1",
  "submittedAt": "2026-06-05T00:00:00.000Z",
  "answeredCount": 17,
  "score": 11
}
```

Note:

- `score` on exited attempts currently remains in the planned payload, but it is teacher-facing only.
- If needed later, this can be removed to keep exit records cleaner.

## Meaning of `skillBreakdown`

`skillBreakdown` is the teacher-facing diagnostic summary by tag.

Example:

```json
{
  "grammar": { "correct": 34, "total": 52, "wrong": 18, "percentage": 65 },
  "vocabulary": { "correct": 18, "total": 24, "wrong": 6, "percentage": 75 },
  "functional_language": { "correct": 10, "total": 12, "wrong": 2, "percentage": 83 },
  "numbers_time": { "correct": 6, "total": 12, "wrong": 6, "percentage": 50 }
}
```

This is important because overall score alone is not useful enough for lesson planning.

## Tagging Rules

The current preferred A1 tagging model uses only 4 broad categories:

- `grammar`
- `vocabulary`
- `functional_language`
- `numbers_time`

Reason for grouping:

- lighter payload
- simpler teacher analysis
- clearer weakness summaries
- less fragmentation than detailed subskills

For future levels, use the same grouped-tag strategy unless a strong reason appears to expand it.

Current live level tag sets:

- `A1`: `grammar`, `vocabulary`, `functional_language`, `numbers_time`
- `A2`: `grammar`, `vocabulary`, `functional_language`, `numbers_time`
- `B1`: `grammar`, `vocabulary`, `functional_language`, `reading`, `sentence_control`, `communication`
- `B2`: `grammar`, `vocabulary`, `reading`, `sentence_control`, `discourse_register`, `writing`

## Content Format Rules

One `.docx` file per level:

- `A1.docx`
- `A2.docx`
- `B1.docx`
- `B2.docx`

Preferred structure:

```text
1. My name ___ Alex.
Tag: grammar
A. am
B. is
C. are
D. be
Answer: B
```

Optional instruction:

```text
Instruction: Choose the best answer.
```

Optional passage block:

```text
Reading Text:
[shared passage here]
```

Optional final writing task:

```text
120. Short Essay Task
Tag: writing
Prompt: Write 100-150 words. Do you think online lessons can be as effective as classroom lessons? Give your opinion and support it with reasons and examples.
```

Avoid:

- tables
- comments
- tracked changes
- floating text boxes

## Current A1 Source Decision

The selected A1 source file is the grouped-tag version:

- `A1_grouped_tags.docx`

This version is preferred over the detailed-tag version because it is easier to summarize and lighter for payload construction.

## Design Direction

Visual design follows the earlier `handoff.md` direction:

- premium academic feeling
- calm and modern
- glassmorphism-inspired surfaces
- deep blue atmospheric background
- serif headline plus sans-serif body

### Background

- dark blue gradient
- soft glow shapes
- subtle grid/overlay texture

### Typography

- headings: `DM Serif Display`
- body: `Manrope`

### Hero Panel

- large rounded white glass panel
- eyebrow label above the main heading
- homepage headline currently fixed to two lines:
  - `CEFR placement tests`
  - `for A1 to B2 levels`

### Card Grid

- four level cards
- 2-column layout on larger screens
- 1-column layout on smaller screens

### Student-Facing Principle

Do not show internal implementation or build-status language to students.

Examples of content to avoid in the student UI:

- `A1 ready for local testing`
- `shell ready`
- internal category labels on question cards

## Local File / Navigation Rules

Because the site is often opened directly from the filesystem during testing:

- use explicit `index.html` links instead of folder-only links

Example:

- use `tests/a1/index.html`
- do not use only `tests/a1/`

This prevents browsers from opening directory listings instead of the intended page.

## Current File Map

Main files:

- [index.html](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/index.html)
- [styles.css](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/styles.css)
- [app-config.js](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/app-config.js)
- [app.js](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/app.js)
- [data/tests.js](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/data/tests.js)

Level pages:

- [tests/a1/index.html](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/tests/a1/index.html)
- [tests/a2/index.html](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/tests/a2/index.html)
- [tests/b1/index.html](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/tests/b1/index.html)
- [tests/b2/index.html](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/tests/b2/index.html)

Reference docs:

- [CONTENT_SCHEMA.md](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/CONTENT_SCHEMA.md)
- [project_readme.md](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/project_readme.md)

## Current Technical Settings

From `app-config.js`:

- `questionsPerSection = 5`
- `finalizeDelayMs = 1400`
- `submissionEndpoint = ""`
- `submissionEnabled = false`

Current meaning:

- results submission is not active yet
- local testing should happen first

## Still To Do

### Short-Term

- test the full local `A1` student flow manually
- test the full local `A2` student flow manually
- test the full local `B1` reading sections manually
- test the full local `B2` writing section manually
- gather UI adjustments after user testing
- confirm final wording on landing and result screens
- decide whether exited payload should keep `score`

### After A1 Local Approval

- create Google Apps Script receiver
- create Google Sheet structure
- connect `submissionEndpoint`
- enable automatic result submission

### Content Expansion

- content import complete for `A1` to `B2`
- keep future imports aligned with passage and writing support

### Publishing

- fix `gh` authentication
- create GitHub repository
- push local project
- enable GitHub Pages

## Important Project Preferences

- Keep the site static.
- Keep hosting free.
- Prefer simplicity over framework complexity.
- Keep payloads lean.
- Prioritize diagnostic usefulness over raw score alone.
- Students should not see internal teacher logic or technical states.
- Exit attempts should not reveal marks to students.
- Finish attempts should show full marked review.
- The UI should feel refined, academic, and calm rather than utilitarian.
- Do not advise changing `app-config.js` casually during live submission troubleshooting unless the change is well-understood and low-risk.
- Prefer debugging and isolating Apps Script / deployment issues first before recommending frontend config edits that could break a working submission flow.

# Apps Script Setup

This file explains how to connect the static site to Google Apps Script and Google Sheets for automatic result submission.

## Overview

The frontend already sends a lean JSON payload when a student:

- finishes a test
- exits a test early

The recommended setup is:

1. Create one Google Sheet to store submissions.
2. Create one Google Apps Script web app as the receiver.
3. Paste the web app URL into `app-config.js`.
4. Enable submission in the frontend.

## Files In This Repo

- Apps Script receiver: [apps-script/Code.gs](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/apps-script/Code.gs)
- Frontend config: [app-config.js](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/app-config.js)

## What The Script Stores

The script writes one row per submission with these columns:

1. `Submitted At`
2. `Status`
3. `Student Name`
4. `Level`
5. `Score`
6. `Total Questions`
7. `Percentage`
8. `Answered Count`
9. `Writing Word Count`
10. `Skill Breakdown Summary`
11. `Skill Breakdown JSON`
12. `Answers JSON`
13. `Writing Response`

This keeps the sheet readable while still preserving the detailed answer-level diagnostic data.

## Step 1: Create The Google Sheet

1. Go to Google Sheets.
2. Create a new blank spreadsheet.
3. Give it a name such as `CEFR Placement Test Results`.
4. Copy the spreadsheet ID from the URL.

Example:

```text
https://docs.google.com/spreadsheets/d/SPREADSHEET_ID_HERE/edit
```

## Step 2: Create The Apps Script Project

1. In that Google Sheet, click `Extensions` > `Apps Script`.
2. A new Apps Script project will open.
3. Delete the default code in `Code.gs`.
4. Open [apps-script/Code.gs](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/apps-script/Code.gs) from this repo.
5. Copy its contents into the Apps Script editor.

## Step 3: Paste Your Sheet ID

At the top of `Code.gs`, replace:

```js
const SHEET_ID = "PASTE_GOOGLE_SHEET_ID_HERE";
```

with your real Google Sheet ID.

Example:

```js
const SHEET_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890";
```

Leave this as-is unless you want a different sheet tab name:

```js
const SHEET_NAME = "Submissions";
```

## Step 4: Save The Script

1. Click `Save`.
2. Name the Apps Script project something like:
   `CEFR Placement Test Receiver`

## Step 5: Deploy As A Web App

1. Click `Deploy` > `New deployment`.
2. Under `Select type`, choose `Web app`.
3. Use these settings:
   - `Execute as`: `Me`
   - `Who has access`: `Anyone`
4. Click `Deploy`.
5. Authorize the script when Google asks.
6. Copy the `Web app URL`.

Important:

- Use the `/exec` URL, not the `/dev` URL.
- If you later change the script code, deploy a new version and keep the new `/exec` URL if Google gives you one.

## Step 6: Test The Web App URL

Open the deployed `/exec` URL in a browser.

You should see JSON similar to:

```json
{"ok":true,"service":"cefr-placement-tests","sheetName":"Submissions"}
```

If that appears, the web app is alive.

## Step 7: Connect The Frontend

Open [app-config.js](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/app-config.js) and replace:

```js
submissionEndpoint: "",
submissionEnabled: false
```

with:

```js
submissionEndpoint: "YOUR_APPS_SCRIPT_EXEC_URL_HERE",
submissionEnabled: true
```

Example:

```js
submissionEndpoint: "https://script.google.com/macros/s/AKfycb.../exec",
submissionEnabled: true
```

## Step 8: Publish The Updated Frontend

After updating `app-config.js`:

1. Commit the change locally.
2. Push to GitHub.
3. Wait for GitHub Pages to refresh.

## Step 9: End-To-End Testing

### Completed submission test

1. Open one test.
2. Enter a student name like `Test Student`.
3. Answer a few questions.
4. Click `Finish test`.
5. Wait for the finalizing screen.
6. Check the Google Sheet.

Expected result:

- one new row
- `Status = completed`
- score fields filled
- skill summary filled
- answers JSON filled
- writing fields filled only for `B2`

### Exited submission test

1. Open one test.
2. Enter a student name like `Exit Test`.
3. Answer a few questions or none.
4. Click `Exit exam` > `Exit now`.
5. Check the Google Sheet.

Expected result:

- one new row
- `Status = exited`
- `Answered Count` filled
- no marked review shown to the student

## Current Frontend Submission Behavior

The frontend currently:

- tries `navigator.sendBeacon()` first
- falls back to `fetch(..., { keepalive: true, mode: "no-cors" })`
- sends the payload as plain-text JSON

This design is intentional. It is friendlier to a static GitHub Pages site and reduces CORS friction with Apps Script.

## Notes About Payload Shape

### Completed attempts

Completed submissions include:

- `status`
- `studentName`
- `level`
- `submittedAt`
- `score`
- `totalQuestions`
- `percentage`
- `skillBreakdown`
- `answers`
- `writingResponse`
- `writingWordCount`

### Exited attempts

Exited submissions include:

- `status`
- `studentName`
- `level`
- `submittedAt`
- `answeredCount`
- `score`

## If Something Fails

Check these first:

1. `SHEET_ID` was updated correctly in Apps Script.
2. The Apps Script deployment is a `Web app`.
3. Access is set to `Anyone`.
4. The frontend uses the `/exec` URL.
5. `submissionEnabled` is `true`.
6. You pushed the updated frontend to GitHub Pages.

## Recommended Next Step

Once the Apps Script is deployed, update [app-config.js](/C:/Users/Mostafa%20Hammad/Documents/CEFR%20placement%20tests/app-config.js), then run one completed test and one exited test before using it with real students.

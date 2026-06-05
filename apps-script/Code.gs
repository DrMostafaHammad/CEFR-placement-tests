const SHEET_ID = "PASTE_GOOGLE_SHEET_ID_HERE";
const SHEET_NAME = "Submissions";

const HEADERS = [
  "Submitted At",
  "Status",
  "Student Name",
  "Level",
  "Score",
  "Total Questions",
  "Percentage",
  "Answered Count",
  "Writing Word Count",
  "Skill Breakdown Summary",
  "Skill Breakdown JSON",
  "Answers JSON",
  "Writing Response"
];

function doGet() {
  return jsonResponse({
    ok: true,
    service: "cefr-placement-tests",
    sheetName: SHEET_NAME
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const payload = parsePayload_(e);
    validatePayload_(payload);

    const sheet = getSheet_();
    ensureHeaders_(sheet);

    const row = buildRow_(payload);
    sheet.appendRow(row);

    return jsonResponse({
      ok: true,
      status: payload.status,
      level: payload.level
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      error: error.message
    });
  } finally {
    lock.releaseLock();
  }
}

function parsePayload_(e) {
  if (!e || !e.postData) {
    throw new Error("Missing POST data.");
  }

  const raw = String(e.postData.contents || "").trim();
  if (!raw) {
    throw new Error("Empty request body.");
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error("Invalid JSON payload.");
  }
}

function validatePayload_(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Payload must be an object.");
  }

  if (payload.status !== "completed" && payload.status !== "exited") {
    throw new Error("Payload status must be completed or exited.");
  }

  if (!String(payload.studentName || "").trim()) {
    throw new Error("Student name is required.");
  }

  if (!String(payload.level || "").trim()) {
    throw new Error("Level is required.");
  }

  if (!String(payload.submittedAt || "").trim()) {
    throw new Error("Submission timestamp is required.");
  }
}

function getSheet_() {
  if (!SHEET_ID || SHEET_ID === "PASTE_GOOGLE_SHEET_ID_HERE") {
    throw new Error("Update SHEET_ID in Code.gs before deploying.");
  }

  const spreadsheet = SpreadsheetApp.openById(SHEET_ID);
  const existingSheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (existingSheet) {
    return existingSheet;
  }

  return spreadsheet.insertSheet(SHEET_NAME);
}

function ensureHeaders_(sheet) {
  const currentHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  const isEmpty = currentHeaders.every((value) => !value);
  const mismatch = currentHeaders.some((value, index) => value !== HEADERS[index]);

  if (isEmpty || mismatch) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
}

function buildRow_(payload) {
  const skillBreakdown = payload.skillBreakdown || {};
  const answers = payload.answers || [];
  const writingResponse = payload.writingResponse || "";
  const writingWordCount = Number(payload.writingWordCount || 0);

  return [
    formatSubmittedAt_(payload.submittedAt),
    payload.status || "",
    String(payload.studentName || "").trim(),
    payload.level || "",
    normalizeNumber_(payload.score),
    normalizeNumber_(payload.totalQuestions),
    normalizeNumber_(payload.percentage),
    normalizeNumber_(payload.answeredCount),
    writingWordCount || "",
    summarizeSkills_(skillBreakdown),
    safeJson_(skillBreakdown),
    safeJson_(answers),
    writingResponse
  ];
}

function summarizeSkills_(skillBreakdown) {
  return Object.keys(skillBreakdown)
    .sort()
    .map((key) => {
      const item = skillBreakdown[key] || {};
      const correct = normalizeNumber_(item.correct) || 0;
      const total = normalizeNumber_(item.total) || 0;
      const percentage = normalizeNumber_(item.percentage) || 0;
      return key + ": " + correct + "/" + total + " (" + percentage + "%)";
    })
    .join(" | ");
}

function normalizeNumber_(value) {
  return typeof value === "number" && isFinite(value) ? value : "";
}

function safeJson_(value) {
  return value ? JSON.stringify(value) : "";
}

function formatSubmittedAt_(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  if (isNaN(date.getTime())) {
    return String(value);
  }

  return Utilities.formatDate(date, "Europe/Istanbul", "dd/MM/yy - HH:mm");
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

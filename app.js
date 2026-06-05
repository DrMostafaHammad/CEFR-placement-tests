(function () {
  const appConfig = window.APP_CONFIG || {};
  const tests = window.TEST_CATALOG || {};

  if (document.body.dataset.page !== "test") {
    return;
  }

  const level = document.body.dataset.level;
  const test = tests[level];
  const root = document.getElementById("app");

  if (!root || !test) {
    return;
  }

  const state = {
    studentName: "",
    currentSection: 0,
    answers: {},
    view: "intro",
    result: null,
    pendingExit: false
  };

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function getSections() {
    const chunkSize = appConfig.questionsPerSection || 5;
    const items = test.questions || [];
    return Array.from({ length: Math.ceil(items.length / chunkSize) }, (_, index) => {
      const start = index * chunkSize;
      return items.slice(start, start + chunkSize);
    });
  }

  function formatPercent(value) {
    return Number.isFinite(value) ? `${value}%` : "0%";
  }

  function getOptionLabel(question, value) {
    const match = (question.options || []).find((option) => option.value === value);
    return match ? `${match.value}. ${match.label}` : value || "No answer";
  }

  function getSelectedOption(questionId) {
    return state.answers[questionId] || "";
  }

  function getWritingResponse(questionId) {
    return state.answers[questionId] || "";
  }

  function countWords(text) {
    const trimmed = String(text || "").trim();
    if (!trimmed) {
      return 0;
    }

    return trimmed.split(/\s+/).length;
  }

  function countAnswered() {
    return (test.questions || []).reduce((count, question) => {
      const value = state.answers[question.id];
      if (!value) {
        return count;
      }

      if (question.type === "writing") {
        return value.trim() ? count + 1 : count;
      }

      return count + 1;
    }, 0);
  }

  function getReadingBlockForSection(questions) {
    const readingQuestions = questions.filter((question) => question.skillTag === "reading" && question.passage);
    if (!readingQuestions.length) {
      return null;
    }

    const sharedPassage = readingQuestions[0].passage;
    const samePassage = readingQuestions.every((question) => question.passage === sharedPassage);

    if (!samePassage) {
      return null;
    }

    return {
      passage: sharedPassage,
      start: readingQuestions[0].number,
      end: readingQuestions[readingQuestions.length - 1].number,
      label: `Reading Passage ${readingQuestions[0].number < 60 ? "1" : "2"}`
    };
  }

  function computeCompletedPayload() {
    const questions = test.questions || [];
    const autoQuestions = questions.filter((question) => question.type !== "writing");
    const writingQuestion = questions.find((question) => question.type === "writing");
    let score = 0;
    const skillMap = {};
    const answers = autoQuestions.map((question) => {
      const selected = getSelectedOption(question.id);
      const result = selected === question.correctAnswer ? "correct" : "incorrect";
      const skillTag = question.skillTag || "untagged";

      if (!skillMap[skillTag]) {
        skillMap[skillTag] = { correct: 0, total: 0, wrong: 0, percentage: 0 };
      }

      skillMap[skillTag].total += 1;

      if (result === "correct") {
        score += 1;
        skillMap[skillTag].correct += 1;
      } else {
        skillMap[skillTag].wrong += 1;
      }

      return {
        questionNumber: question.number,
        skillTag,
        result
      };
    });

    Object.values(skillMap).forEach((entry) => {
      entry.percentage = entry.total ? Math.round((entry.correct / entry.total) * 100) : 0;
    });

    const totalQuestions = autoQuestions.length;
    const percentage = totalQuestions ? Math.round((score / totalQuestions) * 100) : 0;

    const writingResponse = writingQuestion ? getWritingResponse(writingQuestion.id).trim() : "";
    const writingWordCount = writingQuestion ? countWords(writingResponse) : 0;

    return {
      status: "completed",
      studentName: state.studentName,
      level: test.level,
      submittedAt: new Date().toISOString(),
      score,
      totalQuestions,
      percentage,
      skillBreakdown: skillMap,
      answers,
      writingResponse,
      writingWordCount
    };
  }

  function computeExitedPayload() {
    const answeredCount = countAnswered();
    const score = (test.questions || []).filter((question) => question.type !== "writing").reduce((sum, question) => {
      return sum + (getSelectedOption(question.id) === question.correctAnswer ? 1 : 0);
    }, 0);

    return {
      status: "exited",
      studentName: state.studentName,
      level: test.level,
      submittedAt: new Date().toISOString(),
      answeredCount,
      score
    };
  }

  function computeReviewResult() {
    const payload = computeCompletedPayload();
    const answersByQuestion = new Map((test.questions || []).map((question) => {
      const selected = getSelectedOption(question.id);
      return [question.id, {
        selected,
        isCorrect: selected === question.correctAnswer
      }];
    }));

    return { payload, answersByQuestion };
  }

  function getCompletionStats() {
    const total = (test.questions || []).length;
    const answered = countAnswered();
    const remaining = Math.max(total - answered, 0);

    return { total, answered, remaining };
  }

  async function submitPayload(payload) {
    if (!appConfig.submissionEnabled || !appConfig.submissionEndpoint) {
      return { ok: true, skipped: true };
    }

    const body = JSON.stringify(payload);

    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
        const sent = navigator.sendBeacon(appConfig.submissionEndpoint, blob);
        if (sent) {
          return { ok: true, method: "beacon" };
        }
      }
    } catch (error) {
      console.warn("Beacon submission failed", error);
    }

    try {
      await fetch(appConfig.submissionEndpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body,
        keepalive: true,
        mode: "no-cors"
      });
      return { ok: true, method: "fetch" };
    } catch (error) {
      console.warn("Fallback submission failed", error);
      return { ok: false };
    }
  }

  async function finalize(mode) {
    state.pendingExit = false;
    state.view = "finalizing";
    render();

    const payload = mode === "completed" ? computeCompletedPayload() : computeExitedPayload();
    await Promise.all([
      submitPayload(payload),
      new Promise((resolve) => window.setTimeout(resolve, appConfig.finalizeDelayMs || 1400))
    ]);

    if (mode === "completed") {
      state.result = computeReviewResult();
      state.view = "review";
    } else {
      state.result = payload;
      state.view = "exited";
    }

    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderIntro() {
    const totalSections = Math.ceil((test.questions || []).length / (appConfig.questionsPerSection || 5));
    root.innerHTML = `
      <div class="app-shell">
        <section class="app-panel panel-stack">
          <span class="panel-chip">${escapeHtml(test.level)} Test</span>
          <h1>${escapeHtml(test.title)}</h1>
          <p class="lead">${escapeHtml(test.description)}</p>
          <div class="meta-row">
            <span class="meta-pill">${escapeHtml(test.subtitle)}</span>
            <span class="meta-pill">${(test.questions || []).length} questions</span>
            <span class="meta-pill">${appConfig.questionsPerSection || 5} per section</span>
          </div>
        </section>

        <section class="app-panel panel-stack" style="margin-top: 18px;">
          <div class="meta-row">
            <span class="meta-pill">${totalSections || 0} sections</span>
            <span class="meta-pill">Automatic marking</span>
            <span class="meta-pill">One final review page</span>
          </div>
          <div class="empty-state">
            Please enter your full name exactly as you want it recorded. Once the test begins, move through the sections using the navigation buttons at the bottom of the page.
          </div>
          <div class="input-group">
            <label for="studentName"><strong>Full name</strong></label>
            <input id="studentName" class="text-input" name="studentName" type="text" placeholder="Enter your full name" value="${escapeHtml(state.studentName)}">
          </div>
          <div class="button-row">
            <button id="startTest" class="button" type="button">Start test</button>
            <a class="ghost-button" href="../../index.html">Return home</a>
          </div>
        </section>
      </div>
    `;

    document.getElementById("studentName").addEventListener("input", (event) => {
      state.studentName = event.target.value;
    });

    document.getElementById("startTest").addEventListener("click", () => {
      const trimmedName = state.studentName.trim();
      if (!trimmedName) {
        window.alert("Please enter your full name before starting the test.");
        return;
      }

      state.studentName = trimmedName;
      state.view = (test.questions || []).length ? "questions" : "empty";
      render();
    });
  }

  function renderEmptyState() {
    root.innerHTML = `
      <div class="app-shell">
        <div class="app-topbar">
          <a class="ghost-button" href="../../index.html">Return home</a>
        </div>
        <section class="app-panel panel-stack">
          <span class="panel-chip">${escapeHtml(test.level)} Test</span>
          <h1>${escapeHtml(test.title)}</h1>
          <div class="empty-state">
            This test structure is ready, but the question content has not been added yet. Once the `.docx` material is supplied, the full exam will appear here.
          </div>
        </section>
      </div>
    `;
  }

  function renderQuestions() {
    const sections = getSections();
    const totalSections = sections.length;
    const sectionQuestions = sections[state.currentSection] || [];
    const progress = totalSections ? ((state.currentSection + 1) / totalSections) * 100 : 0;
    const stats = getCompletionStats();
    const readingBlock = getReadingBlockForSection(sectionQuestions);

    root.innerHTML = `
      <div class="app-shell">
        <div class="app-topbar">
          <button id="exitExam" class="danger-button" type="button">Exit exam</button>
          <span class="meta-pill">${escapeHtml(state.studentName)}</span>
        </div>

        <section class="app-panel">
          <div class="section-indicator">
            <div>
              <span class="panel-chip">${escapeHtml(test.title)}</span>
              <h2>Section ${state.currentSection + 1} of ${totalSections}</h2>
            </div>
            <div class="meta-row">
              <span class="meta-pill">${stats.answered} answered</span>
              <span class="meta-pill">${stats.remaining} remaining</span>
            </div>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-bar" style="width: ${progress}%;"></div>
          </div>
          <p class="lead">Choose one answer for each question. You can move back to earlier sections before finishing the test.</p>
        </section>

        <section class="question-list" style="margin-top: 18px;">
          ${readingBlock ? `
            <article class="question-card reading-card">
              <div class="question-meta">
                <span class="question-number">${escapeHtml(readingBlock.label)}</span>
              </div>
              <p class="question-instruction">Questions ${readingBlock.start} to ${readingBlock.end} are based on the reading passage below.</p>
              <div class="question-passage">${escapeHtml(readingBlock.passage)}</div>
            </article>
          ` : ""}
          ${sectionQuestions.map((question) => `
            <article class="question-card">
              <div class="question-meta">
                <span class="question-number">Question ${question.number}</span>
              </div>
              ${question.instruction ? `<p class="question-instruction">${escapeHtml(question.instruction)}</p>` : ""}
              <p class="question-text">${escapeHtml(question.text)}</p>
              ${question.type === "writing" ? `
                <div class="writing-block">
                  <p class="writing-prompt">${escapeHtml(question.prompt || "")}</p>
                  <label class="visually-hidden" for="writing-${question.id}">Writing response</label>
                  <textarea id="writing-${question.id}" class="writing-textarea" rows="12" placeholder="Write your response here...">${escapeHtml(getWritingResponse(question.id))}</textarea>
                  <div class="writing-meta">
                    <span class="meta-pill">Target: ${question.minWords || 100}-${question.maxWords || 150} words</span>
                    <span id="wordCount-${question.id}" class="meta-pill">${countWords(getWritingResponse(question.id))} words</span>
                  </div>
                </div>
              ` : `
                <div class="option-list">
                  ${question.options.map((option) => `
                    <label class="option-label">
                      <input type="radio" name="question-${question.id}" value="${escapeHtml(option.value)}" ${getSelectedOption(question.id) === option.value ? "checked" : ""}>
                      <span class="option-text"><strong>${escapeHtml(option.value)}.</strong> ${escapeHtml(option.label)}</span>
                    </label>
                  `).join("")}
                </div>
              `}
            </article>
          `).join("")}
        </section>

        <section class="app-panel" style="margin-top: 18px;">
          <div class="nav-row">
            <button id="previousSection" class="ghost-button" type="button" ${state.currentSection === 0 ? "disabled" : ""}>Previous section</button>
            <button id="nextSection" class="button" type="button">${state.currentSection === totalSections - 1 ? "Finish test" : "Next section"}</button>
          </div>
        </section>

        ${state.pendingExit ? `
          <section class="app-panel panel-stack" style="margin-top: 18px;">
            <span class="panel-chip">Confirm Exit</span>
            <h3>Leave this test now?</h3>
            <p class="lead">If you exit, the test will close immediately and no marked review page will be shown.</p>
            <div class="button-row">
              <button id="confirmExit" class="danger-button" type="button">Exit now</button>
              <button id="cancelExit" class="ghost-button" type="button">Stay in test</button>
            </div>
          </section>
        ` : ""}
      </div>
    `;

    sectionQuestions.forEach((question) => {
      if (question.type === "writing") {
        const textarea = document.getElementById(`writing-${question.id}`);
        const wordCount = document.getElementById(`wordCount-${question.id}`);
        textarea.addEventListener("input", (event) => {
          const value = event.target.value;
          state.answers[question.id] = value;
          wordCount.textContent = `${countWords(value)} words`;
        });
        return;
      }

      const radios = root.querySelectorAll(`input[name="question-${question.id}"]`);
      radios.forEach((radio) => {
        radio.addEventListener("change", (event) => {
          state.answers[question.id] = event.target.value;
        });
      });
    });

    document.getElementById("exitExam").addEventListener("click", () => {
      state.pendingExit = true;
      render();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    });

    if (state.pendingExit) {
      document.getElementById("confirmExit").addEventListener("click", () => finalize("exited"));
      document.getElementById("cancelExit").addEventListener("click", () => {
        state.pendingExit = false;
        render();
      });
    }

    document.getElementById("previousSection").addEventListener("click", () => {
      if (state.currentSection > 0) {
        state.pendingExit = false;
        state.currentSection -= 1;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    document.getElementById("nextSection").addEventListener("click", () => {
      if (state.currentSection === totalSections - 1) {
        finalize("completed");
        return;
      }

      state.pendingExit = false;
      state.currentSection += 1;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function renderFinalizing() {
    root.innerHTML = `
      <div class="app-shell">
        <section class="status-panel">
          <div>
            <div class="spinner" aria-hidden="true"></div>
            <h2>Preparing your results...</h2>
            <p>Your answers are being processed now. Please wait a moment while the test is finalized.</p>
          </div>
        </section>
      </div>
    `;
  }

  function renderReview() {
    const payload = state.result.payload;
    const writingQuestion = (test.questions || []).find((question) => question.type === "writing");

    root.innerHTML = `
      <div class="app-shell">
        <section class="app-panel">
          <span class="panel-chip">${escapeHtml(test.level)} Completed</span>
          <h1>${escapeHtml(test.title)} Results</h1>
          <p class="lead">Here is your marked review. Each question shows whether your answer was correct or incorrect, and any mistake also shows the correct answer.</p>

          <div class="results-summary">
            <div class="summary-block"><span class="meta-label">Student</span><strong>${escapeHtml(state.studentName)}</strong></div>
            <div class="summary-block"><span class="meta-label">Score</span><strong>${payload.score}/${payload.totalQuestions}</strong></div>
            <div class="summary-block"><span class="meta-label">Percentage</span><strong>${formatPercent(payload.percentage)}</strong></div>
            <div class="summary-block"><span class="meta-label">Submitted</span><strong>${escapeHtml(new Date(payload.submittedAt).toLocaleString())}</strong></div>
          </div>

          ${writingQuestion ? `
            <div class="empty-state" style="margin-top: 18px;">
              The short writing task is included below for teacher review and is not part of the automatic score.
            </div>
          ` : ""}

          <div class="skill-grid">
            ${Object.entries(payload.skillBreakdown).map(([tag, data]) => `
              <div class="skill-card">
                <span class="meta-label">${escapeHtml(tag)}</span>
                <p><strong>${data.correct}/${data.total}</strong> correct (${data.percentage}%)</p>
              </div>
            `).join("")}
          </div>
        </section>

        <section class="question-list" style="margin-top: 18px;">
          ${(test.questions || []).map((question) => {
            if (question.type === "writing") {
              return `
                <article class="result-card">
                  <div class="question-meta">
                    <span class="question-number">Question ${question.number}</span>
                    <span class="review-status teacher">${escapeHtml(question.reviewNote || "Teacher review required")}</span>
                  </div>
                  <p class="question-text">${escapeHtml(question.text)}</p>
                  <div class="writing-prompt">${escapeHtml(question.prompt || "")}</div>
                  <div class="review-answer"><strong>Word count:</strong> ${payload.writingWordCount || 0}</div>
                  <div class="review-answer"><strong>Your response:</strong></div>
                  <div class="question-passage">${escapeHtml(payload.writingResponse || "No response provided.")}</div>
                </article>
              `;
            }

            const review = state.result.answersByQuestion.get(question.id);
            const selectedLabel = review.selected ? `${review.selected}` : "No answer";
            const statusClass = review.isCorrect ? "correct" : "incorrect";
            const statusText = review.isCorrect ? "Correct" : "Incorrect";

            return `
              <article class="result-card">
                <div class="question-meta">
                  <span class="question-number">Question ${question.number}</span>
                  <span class="review-status ${statusClass}">${statusText}</span>
                </div>
                <p class="question-text">${escapeHtml(question.text)}</p>
                <div class="review-answer">
                  <strong>Your answer:</strong> ${escapeHtml(getOptionLabel(question, selectedLabel))}
                </div>
                ${review.isCorrect ? "" : `<div class="review-answer"><strong>Correct answer:</strong> ${escapeHtml(getOptionLabel(question, question.correctAnswer))}</div>`}
              </article>
            `;
          }).join("")}
        </section>
      </div>
    `;
  }

  function renderExited() {
    root.innerHTML = `
      <div class="app-shell">
        <section class="status-panel">
          <div>
            <h2>Test closed.</h2>
            <p>You may now close this page.</p>
          </div>
        </section>
      </div>
    `;
  }

  function render() {
    if (state.view === "intro") {
      renderIntro();
      return;
    }

    if (state.view === "empty") {
      renderEmptyState();
      return;
    }

    if (state.view === "questions") {
      renderQuestions();
      return;
    }

    if (state.view === "finalizing") {
      renderFinalizing();
      return;
    }

    if (state.view === "review") {
      renderReview();
      return;
    }

    if (state.view === "exited") {
      renderExited();
    }
  }

  render();
})();

// @ts-check
// Blue Book essay page behavior: word count, local draft autosave, submit.
// Plain browser JavaScript with no build step. The DOM contract lives in src/page.ts.

(() => {
  const form = /** @type {HTMLFormElement | null} */ (document.getElementById("essay-form"));
  if (!form) return;

  const id = form.dataset.essayId ?? "";
  const textarea = /** @type {HTMLTextAreaElement} */ (document.getElementById("essay-text"));
  const wordCount = /** @type {HTMLElement} */ (document.getElementById("word-count"));
  const saveStatus = /** @type {HTMLElement} */ (document.getElementById("save-status"));
  const submitBtn = /** @type {HTMLButtonElement} */ (document.getElementById("submit-btn"));
  const errorBox = /** @type {HTMLElement} */ (document.getElementById("error"));
  const touchWarning = /** @type {HTMLElement} */ (document.getElementById("touch-warning"));

  const DRAFT_KEY = `bluebook:draft:${id}`;
  const STARTED_KEY = `bluebook:started:${id}`;
  const NETWORK_ERROR = "Couldn't submit. Check your connection and try again.";

  /** @param {string} key */
  function load(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  /** @param {string} key @param {string} value */
  function store(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(STARTED_KEY);
    } catch {
      // Storage unavailable; nothing to clear.
    }
  }

  /** Same definition as countWords in src/limits.ts. @param {string} text */
  function countWords(text) {
    return text.split(/\s+/).filter(Boolean).length;
  }

  function updateWordCount() {
    const n = countWords(textarea.value);
    wordCount.textContent = `${n} ${n === 1 ? "word" : "words"}`;
  }

  /** @param {string} message */
  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  // Restore any saved draft.
  const draft = load(DRAFT_KEY);
  if (draft !== null) textarea.value = draft;
  updateWordCount();

  // Warn touch-only devices (no fine pointer); never block.
  if (matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches) {
    touchWarning.hidden = false;
  }

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let saveTimer;
  textarea.addEventListener("input", () => {
    updateWordCount();
    if (load(STARTED_KEY) === null) store(STARTED_KEY, new Date().toISOString());
    saveStatus.textContent = "";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (store(DRAFT_KEY, textarea.value)) saveStatus.textContent = "Draft saved";
    }, 500);
  });

  // Save immediately when the page is hidden or closed, so no keystrokes are lost
  // to the autosave delay.
  let submitted = false;
  function saveNow() {
    clearTimeout(saveTimer);
    if (!submitted) store(DRAFT_KEY, textarea.value);
  }
  addEventListener("pagehide", saveNow);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveNow();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideError();

    const text = textarea.value;
    if (text.trim().length === 0) {
      showError("Write something before submitting.");
      return;
    }
    if (!confirm("Submit your essay? You won't be able to edit it after.")) return;

    // Make sure the latest text is saved locally before the network call.
    clearTimeout(saveTimer);
    store(DRAFT_KEY, text);
    submitBtn.disabled = true;

    try {
      const res = await fetch(`/e/${encodeURIComponent(id)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, started_at: load(STARTED_KEY) }),
      });
      if (res.ok || res.status === 409) {
        submitted = true;
        clearDraft();
        location.reload();
        return;
      }
      /** @type {{ error?: unknown }} */
      let body = {};
      try {
        body = await res.json();
      } catch {
        // Non-JSON error body; fall back to the generic message.
      }
      showError(typeof body.error === "string" ? body.error : NETWORK_ERROR);
    } catch {
      showError(NETWORK_ERROR);
    }
    submitBtn.disabled = false;
  });
})();

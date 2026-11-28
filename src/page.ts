import { escapeHtml, layout } from "./html";
import type { Essay } from "./store";

const AID_ATTRS = [
  'spellcheck="false"',
  'autocorrect="off"',
  'autocapitalize="off"',
  'autocomplete="off"',
  'writingsuggestions="false"',
  'data-gramm="false"',
  'data-gramm_editor="false"',
  'data-enable-grammarly="false"',
  'data-lt-active="false"',
].join(" ");

function header(essay: Essay): string {
  return `<h1>${escapeHtml(essay.title)}</h1>
<p class="prompt">${escapeHtml(essay.prompt)}</p>`;
}

const BEFORE_YOU_START = `<details id="before-you-start" class="notice">
<summary>Before you start: this page turns off spell check and autocorrect, but your device may still autocorrect.</summary>
<ul>
<li><strong>Mac:</strong> System Settings → Keyboard → Text Input → Edit, then turn off “Correct spelling automatically” and “Capitalize words automatically”.</li>
<li><strong>iPad:</strong> Settings → General → Keyboard, then turn off Auto-Correction and Predictive.</li>
<li><strong>Browser extensions:</strong> turn off grammar or writing extensions (such as Grammarly) for this site.</li>
</ul>
</details>`;

export function renderWritePage(essay: Essay): string {
  const id = escapeHtml(essay.id);
  return layout(
    essay.title,
    `${header(essay)}
<div id="touch-warning" class="notice warning" hidden>Blue Book is meant for a computer with a keyboard. Your device's keyboard may autocorrect.</div>
${BEFORE_YOU_START}
<form id="essay-form" data-essay-id="${id}" spellcheck="false" method="post" action="/e/${id}/submit">
<label for="essay-text" class="visually-hidden">Your essay</label>
<textarea id="essay-text" name="text" ${AID_ATTRS}></textarea>
<div id="error" class="error" role="alert" hidden></div>
<div class="toolbar">
<span id="word-count">0 words</span>
<span id="save-status" aria-live="polite"></span>
<button id="submit-btn" type="submit">Submit</button>
</div>
</form>`,
    '<script src="/essay.js" defer></script>',
  );
}

export function renderSubmittedPage(essay: Essay): string {
  return layout(
    essay.title,
    `${header(essay)}
<p class="notice success">Submitted. Go back to your Claude chat and ask for a review.</p>
<div class="submitted-text">${escapeHtml(essay.text ?? "")}</div>`,
  );
}

export function renderNotFoundPage(): string {
  return layout(
    "Not found",
    "<p>No essay here. The link may be wrong, or the essay may have expired.</p>",
  );
}

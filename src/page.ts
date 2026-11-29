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

const HOME_LINK = '<p><a href="/">Go to the Blue Book home page</a></p>';

export function renderNotFoundPage(): string {
  return layout(
    "Not found",
    `<h1>No essay here</h1>\n<p>The link may be wrong, or the essay may have expired.</p>\n${HOME_LINK}`,
  );
}

export function renderPageNotFound(): string {
  return layout(
    "Not found",
    `<h1>Page not found</h1>\n<p>There's nothing at this address.</p>\n${HOME_LINK}`,
  );
}

/** Claude's documented custom-connector install link (prefills the Add custom connector dialog). */
export function installLink(connectorUrl: string): string {
  const params = new URLSearchParams({
    modal: "add-custom-connector",
    connectorName: "Blue Book",
    connectorUrl,
  });
  return `https://claude.ai/customize/connectors?${params.toString().replaceAll("+", "%20")}`;
}

export function renderLandingPage(origin: string): string {
  const connectorUrl = `${origin}/mcp`;
  return layout(
    "Practice essay writing",
    `<header class="hero">
<h1>Write without a safety net.</h1>
<p class="tagline">Practice essay writing with Claude — no spell check, no autocorrect, no help. Then let Claude review exactly what you wrote.</p>
</header>

<section class="section">
<h2>How it works</h2>
<ol class="steps">
<li><span>Ask Claude for an essay prompt.</span></li>
<li><span>Claude gives you a link to a plain writing page with every writing aid turned off.</span></li>
<li><span>Write, hit <strong>Submit</strong>, then ask Claude to review it — spelling and all.</span></li>
</ol>
</section>

<section class="section">
<h2>What a review looks like</h2>
<div class="example">
<figure class="example-card">
<figcaption>You wrote</figcaption>
<p class="example-essay">Every summer we drove to my grandmothers cabin by the lake. I would recieve a list of chores, but their was always time to swim untill the sun went down.</p>
</figure>
<figure class="example-card">
<figcaption>Claude's review</figcaption>
<ul class="example-review">
<li><strong>Spelling:</strong> “recieve” → “receive”, “untill” → “until”.</li>
<li><strong>Grammar:</strong> “their was” → “there was”; “grandmothers” → “grandmother's”.</li>
<li><strong>What works:</strong> the lake and the chores put the reader right there. Next, add one sensory detail. What did the water feel like?</li>
</ul>
</figure>
</div>
<p class="hint">Example. Claude's real feedback depends on your essay and on what you ask it to focus on.</p>
</section>

<section class="section">
<h2>Add Blue Book to Claude</h2>
<div class="card">
<a class="button-link button-big" href="${escapeHtml(installLink(connectorUrl))}" target="_blank" rel="noopener noreferrer">Add to Claude</a>
<p class="hint">Opens Claude with Blue Book filled in. Sign in if asked, check the details, and confirm.</p>
<p class="try">Then start a new chat and say: <q>I want to practice essay writing.</q></p>
<details class="manual">
<summary>Button not working? Add it by hand</summary>
<div class="url-row">
<input id="connector-url" readonly value="${escapeHtml(connectorUrl)}" aria-label="Connector URL" spellcheck="false">
<button id="copy-url" type="button">Copy</button>
</div>
<span id="copy-status" class="hint" aria-live="polite"></span>
<p class="hint">In Claude, open <strong>Customize → Connectors</strong>, choose <strong>Add custom connector</strong>, name it Blue Book, paste the URL above, and leave authentication empty.</p>
</details>
</div>
</section>

<section class="section">
<h2>Good to know</h2>
<ul class="facts">
<li>Use a computer with a keyboard, and turn off your device's own autocorrect (on a Mac: System Settings → Keyboard → Text Input).</li>
<li>No Blue Book account needed — just your Claude account. Essays are deleted after 30 days.</li>
<li>Anyone with an essay's link can read it, so only share links you mean to.</li>
</ul>
</section>`,
    '<script src="/home.js" defer></script>',
  );
}

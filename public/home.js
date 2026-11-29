// @ts-check
// Blue Book landing page: copy the connector URL. The DOM contract lives in src/page.ts.

(() => {
  const input = /** @type {HTMLInputElement | null} */ (document.getElementById("connector-url"));
  const button = document.getElementById("copy-url");
  const status = document.getElementById("copy-status");
  if (!input || !button || !status) return;

  function selectUrl() {
    input?.focus();
    input?.setSelectionRange(0, input.value.length);
  }

  input.addEventListener("focus", selectUrl);

  button.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(input.value);
      status.textContent = "Copied";
    } catch {
      selectUrl();
      status.textContent = "Press Ctrl/⌘+C to copy";
    }
  });
})();

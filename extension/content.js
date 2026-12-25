(() => {
  if (window.__briefReadyGmailLoaded) return;
  window.__briefReadyGmailLoaded = true;

  const BRIEFREADY_URL = "https://brief-ready-sage.vercel.app";
  const MAX_CHARS = 8000;
  const BAR_CLASS = "br-gmail-bar";

  function safeTruncate(str, maxChars) {
    if (str.length <= maxChars) {
      return { value: str, truncated: false };
    }
    let end = maxChars;
    const code = str.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) {
      end -= 1;
    }
    return { value: str.slice(0, end).trimEnd(), truncated: true };
  }

  function encodePayloadToHash(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  function findBodyEl(container) {
    return (
      container.querySelector("div.a3s.aiL") ||
      container.querySelector("div.a3s") ||
      container.querySelector(".ii.gt div")
    );
  }

  function extractMessageData(container) {
    const bodyEl = findBodyEl(container);
    if (!bodyEl) return null;

    const subject =
      document.querySelector("h2.hP")?.textContent?.trim() || "";

    const senderEl = container.querySelector("span.gD");
    const senderName =
      senderEl?.getAttribute("name")?.trim() ||
      senderEl?.textContent?.trim() ||
      "";
    const senderEmail = senderEl?.getAttribute("email")?.trim() || "";
    const sender =
      senderName && senderEmail && senderName !== senderEmail
        ? `${senderName} <${senderEmail}>`
        : senderName || senderEmail;

    const body = (bodyEl.innerText || "")
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!body) return null;

    const combined = subject ? `Subject: ${subject}\n\n${body}` : body;
    const { value: text, truncated } = safeTruncate(combined, MAX_CHARS);

    return {
      v: 1,
      source: "gmail-extension",
      subject,
      sender,
      text,
      truncated,
    };
  }

  function copyQuietly(text) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return;
    navigator.clipboard.writeText(text).catch(() => {});
  }

  function buildBar(messageContainer) {
    const bar = document.createElement("div");
    bar.className = BAR_CLASS;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "br-gmail-btn";
    btn.title = "Send only this open email to BriefReady (no OAuth or inbox access)";

    const dot = document.createElement("span");
    dot.className = "br-gmail-dot";
    const label = document.createElement("span");
    label.textContent = "Analyze in BriefReady";

    btn.append(dot, label);

    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const payload = extractMessageData(messageContainer);
      if (!payload) {
        label.textContent = "No email text found";
        setTimeout(() => {
          label.textContent = "Analyze in BriefReady";
        }, 2000);
        return;
      }

      const encoded = encodePayloadToHash(payload);
      const targetUrl = `${BRIEFREADY_URL}/#brief=${encoded}`;

      // Open synchronously inside the click gesture to avoid popup blockers
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      copyQuietly(payload.text);

      btn.classList.add("br-gmail-btn--done");
      label.textContent = payload.truncated
        ? "Opened (first 8,000 chars)"
        : "Opened + Copied";

      setTimeout(() => {
        btn.classList.remove("br-gmail-btn--done");
        label.textContent = "Analyze in BriefReady";
      }, 2400);
    });

    bar.appendChild(btn);
    return bar;
  }

  function injectButtons() {
    const containers = document.querySelectorAll("div[data-message-id], div.adn.ads");
    containers.forEach((container) => {
      if (container.querySelector(`.${BAR_CLASS}`)) return;
      const bodyEl = findBodyEl(container);
      if (!bodyEl || bodyEl.offsetParent === null) return;

      const anchor = bodyEl.closest(".ii.gt") || bodyEl;
      if (!anchor.parentElement) return;
      anchor.parentElement.insertBefore(buildBar(container), anchor);
    });
  }

  let timer = null;
  function scheduleInject() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      injectButtons();
    }, 250);
  }

  injectButtons();
  const observer = new MutationObserver(scheduleInject);
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("hashchange", scheduleInject);
})();   
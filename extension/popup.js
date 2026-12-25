const PROD_URL = "https://brief-ready-sage.vercel.app";
const LOCAL_URL = "http://localhost:5173";

const previewEl = document.getElementById("preview");
const subjectEl = document.getElementById("subject");
const metaEl = document.getElementById("meta");
const statusEl = document.getElementById("status");
const sendBtn = document.getElementById("sendBtn");
const copyBtn = document.getElementById("copyBtn");
const localToggle = document.getElementById("localToggle");

function setStatus(message, isOk = false) {
  statusEl.textContent = message;
  statusEl.className = isOk ? "status status--ok" : "status";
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

// Self-contained function executed in the active Gmail tab on user click
function extractOpenGmailMessage() {
  const MAX_CHARS = 8000;

  function safeTruncate(str, maxChars) {
    if (str.length <= maxChars) return { value: str, truncated: false };
    let end = maxChars;
    const code = str.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end -= 1;
    return { value: str.slice(0, end).trimEnd(), truncated: true };
  }

  const bodies = Array.from(
    document.querySelectorAll("div.a3s.aiL, div.a3s")
  ).filter((el) => el.offsetParent !== null && (el.innerText || "").trim().length > 0);

  if (bodies.length === 0) return null;

  // Use the last expanded visible email in the thread
  const bodyEl = bodies[bodies.length - 1];
  const container =
    bodyEl.closest("div[data-message-id]") ||
    bodyEl.closest("div.adn.ads") ||
    document;

  const subject = document.querySelector("h2.hP")?.textContent?.trim() || "";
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

async function readActiveEmail() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url || !tab.url.startsWith("https://mail.google.com/")) {
    setStatus("Open an email in Gmail first.");
    return null;
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: extractOpenGmailMessage,
  });

  const payload = results?.[0]?.result || null;
  if (!payload) {
    setStatus("No expanded email body found on this page.");
    return null;
  }

  subjectEl.textContent = payload.subject || "(No subject)";
  metaEl.textContent = `${payload.text.length.toLocaleString()} chars${
    payload.truncated ? " (capped at 8,000)" : ""
  }`;
  previewEl.classList.remove("hidden");
  return payload;
}

sendBtn.addEventListener("click", async () => {
  try {
    const payload = await readActiveEmail();
    if (!payload) return;

    try {
      await navigator.clipboard.writeText(payload.text);
    } catch {
      // Non-fatal: URL hash still carries the full text
    }

    const baseUrl = localToggle.checked ? LOCAL_URL : PROD_URL;
    const url = `${baseUrl}/#brief=${encodePayloadToHash(payload)}`;
    await chrome.tabs.create({ url });
    setStatus("Sent to BriefReady.", true);
  } catch (err) {
    setStatus(`Error: ${err instanceof Error ? err.message : "Could not read tab"}`);
  }
});

copyBtn.addEventListener("click", async () => {
  try {
    const payload = await readActiveEmail();
    if (!payload) return;
    await navigator.clipboard.writeText(payload.text);
    setStatus("Copied email text to clipboard.", true);
  } catch {
    setStatus("Could not copy to clipboard.");
  }
});
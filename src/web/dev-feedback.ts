import type { DiagnosticsLog } from "#web/diagnostics-log.ts";
import { FEEDBACK_PATH, type FeedbackReport } from "#web/feedback-report.ts";

type TakeSnapshots = () => FeedbackReport["snapshots"];

/**
 * Adds a small button to the corner of the page that sends a note, together with the recent
 * diagnostics and snapshots of the app's state, to the development server. Meant for testing on
 * another device, such as a tablet on the local network, where the browser's developer tools are out of reach.
 */
export function installFeedbackButton(
  log: DiagnosticsLog,
  takeSnapshots: TakeSnapshots,
) {
  const dialog = createDialog(log, takeSnapshots);
  const button = element("button", "Feedback", BUTTON_STYLE);
  button.addEventListener("click", () => dialog.showModal());
  document.body.append(button, dialog);
}

function createDialog(
  log: DiagnosticsLog,
  takeSnapshots: TakeSnapshots,
): HTMLDialogElement {
  const dialog = element("dialog", "", DIALOG_STYLE);
  const note = element("textarea", "", "width:100%;height:8em;font:inherit");
  note.placeholder = "What happened, and what did you expect?";
  const status = element("p", "", "margin:0.5em 0");
  const send = element("button", "Send", "");
  const close = element("button", "Close", "margin-left:0.5em");
  close.addEventListener("click", () => dialog.close());
  send.addEventListener("click", async () => {
    status.textContent = "Sending…";
    status.textContent = await sendReport(
      reportFor(note.value, log, takeSnapshots),
    );
    if (status.textContent === SENT) note.value = "";
  });
  dialog.append(note, status, send, close);
  return dialog;
}

const SENT = "Sent. Thank you!";

async function sendReport(report: FeedbackReport): Promise<string> {
  try {
    const response = await fetch(FEEDBACK_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(report),
    });
    return response.ok ? SENT : `Not sent: ${response.status}`;
  } catch (reason) {
    return `Not sent: ${String(reason)}`;
  }
}

function reportFor(
  note: string,
  log: DiagnosticsLog,
  takeSnapshots: TakeSnapshots,
): FeedbackReport {
  return {
    note,
    sentAt: Date.now(),
    url: location.href,
    userAgent: navigator.userAgent,
    entries: log.entries(),
    snapshots: takeSnapshots(),
  };
}

function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  text: string,
  style: string,
): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag);
  created.textContent = text;
  created.style.cssText = style;
  return created;
}

const BUTTON_STYLE =
  "position:fixed;left:8px;bottom:8px;z-index:9999;opacity:0.7;font-size:12px;padding:4px 8px";
const DIALOG_STYLE = "width:min(32em,90vw);font:inherit";

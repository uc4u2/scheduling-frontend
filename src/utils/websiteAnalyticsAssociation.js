const REQUEST = "schedulaa:analytics-association-request";
const REPLY = "schedulaa:analytics-association";
const STAGE = "schedulaa:booking-stage";
const STAGES = new Set(["service_selected", "time_selected"]);
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sentStages = new Set();

let fields = null;

const parentOrigin = () => {
  if (typeof window === "undefined" || !window.parent || window.parent === window) return "";
  try {
    return new URL(document.referrer).origin;
  } catch {
    return "";
  }
};

export function websiteAnalyticsBookingFields() {
  if (!fields?.contextToken || !fields?.sessionId) return {};
  return {
    website_analytics_context: fields.contextToken,
    website_analytics_session: fields.sessionId,
  };
}

export function notifyBookingStage(stage) {
  if (!STAGES.has(stage) || sentStages.has(stage)) return;
  const origin = parentOrigin();
  if (!origin || window.parent === window) return;
  sentStages.add(stage);
  window.parent.postMessage({ type: STAGE, stage }, origin);
}

export function installWebsiteAnalyticsAssociation() {
  if (typeof window === "undefined" || window.__schedulaaAnalyticsAssociation) return;
  window.__schedulaaAnalyticsAssociation = true;
  window.addEventListener("message", (event) => {
    const origin = parentOrigin();
    if (!origin || event.origin !== origin || event.source !== window.parent) return;
    const data = event.data;
    if (!data || data.type !== REPLY) return;
    const contextToken = String(data.contextToken || "");
    const sessionId = String(data.sessionId || "");
    if (!contextToken || contextToken.length > 500 || !SESSION_ID.test(sessionId)) return;
    fields = { contextToken, sessionId };
  });
  const origin = parentOrigin();
  const slug = new URLSearchParams(window.location.search).get("site");
  if (origin && slug && window.parent !== window) {
    window.parent.postMessage({ type: REQUEST, tenantSlug: slug }, origin);
  }
}

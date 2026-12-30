export const emailStatuses = {
  queued: "Queued",
  processing: "Processing",
  accepted: "Accepted by provider",
  delivered: "Delivered",
  deferred: "Deferred",
  bounced: "Bounced",
  failed: "Failed",
  suppressed: "Suppressed",
  disabled: "Disabled",
  unknown: "Unknown",
  cancelled: "Cancelled",
};

const aliases = {
  processed: "accepted",
  sending: "processing",
  failed_to_queue: "failed",
  dropped: "failed",
  spam_report: "suppressed",
  blocked: "suppressed",
};

export function emailStatus(status) {
  const key = aliases[status] || status;
  return Object.hasOwn(emailStatuses, key) ? key : "unknown";
}

export function emailFeedback(result, label = "Email") {
  const status = emailStatus(result?.delivery_status || result?.status);
  const message = {
    queued: "queued.",
    processing: "is being processed.",
    accepted: "accepted by the email provider.",
    delivered: "delivered.",
    deferred: "delivery deferred.",
    bounced: "bounced.",
    failed: "failed.",
    suppressed: "suppressed.",
    disabled: "delivery is disabled.",
    cancelled: "cancelled.",
    unknown: "delivery status is unavailable.",
  }[status];
  const variant = ["delivered", "accepted", "queued"].includes(status) ? "success" :
    ["failed", "bounced"].includes(status) ? "error" : "warning";
  const prefix = result?.reused ? "Existing request. " : "";
  return { message: prefix + label + " " + message, variant };
}

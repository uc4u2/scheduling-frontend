export const websiteDesignPromotionsHelp = [
  {
    title: "What this workspace does",
    content: "Offers & Promotions lets a Platform Owner prepare, publish, import, duplicate, and archive Website Design promotions. It is for the optional one-time Website Design service only; it does not change subscriptions, booking, or tenant-created customer promotions.",
  },
  {
    title: "Create a campaign",
    content: "Start with Create offer. Give the campaign an internal-friendly name and a unique customer-facing promo code made of letters, numbers, dashes, or underscores. Basic Website Setup and its regular price are loaded from the configured platform Stripe Price.",
  },
  {
    title: "Choose a discount and expiry",
    content: "Choose either a fixed USD discount or a percentage. The price summary updates before publishing. Set a future expiry with its clearly labelled timezone, or leave redemptions blank for Unlimited. A supplied redemption limit must be a positive whole number.",
  },
  {
    title: "Package details and visibility",
    content: "The package step writes the approved campaign commitments as Stripe Coupon metadata automatically. Promo code only is the default: customers can save it when they enter the code. All eligible businesses makes the offer discoverable in Manager Offers, but never replaces a customer’s saved offer or sends marketing email.",
  },
  {
    title: "Save draft and publish",
    content: "Save draft stores your work in Schedulaa only and does not write to Stripe. Publish performs the protected Stripe workflow: it creates a Website Design-restricted Coupon and Promotion Code, verifies them, then makes the offer visible. Publishing requires the platform Stripe permissions for Prices, Products, Coupons, and Promotion Codes.",
  },
  {
    title: "Import, duplicate, and archive",
    content: "Import reads one existing eligible Stripe promotion by code without changing Stripe. Duplicate creates a new local draft with no Stripe IDs or redemption history; use a new code and a new future expiry. Archive stops future redemption by disabling only that Promotion Code. It preserves historical purchases and never deletes the shared Coupon.",
  },
  {
    title: "Statuses, refresh, and safe recovery",
    content: "Draft has no Stripe objects. Active can be saved or redeemed. Expired, archived, unavailable, and publishing failed cannot be sold as active offers. Use Refresh Stripe status when a status is uncertain. If publishing fails, review the draft and retry rather than creating a second campaign; the service reconciles safe retries.",
  },
  {
    title: "What customers see",
    content: "Customers can enter a code during registration or from Manager Offers before checkout. Schedulaa detects the matching website setup tier and validates its product restriction; Stripe Checkout does not provide a separate code field for this service. A saved promotion is tenant-scoped, revalidated before checkout, and shown with its actual price and campaign commitments. Registration stays free and no offer is automatically assigned to existing businesses.",
  },
  {
    title: "Assign an offer to businesses",
    content: "Use Assign from an active campaign, Tenant Search, or Tenant 360. Choose the businesses, optionally enable the dismissible dashboard popup, then review the exact recipient count before confirmation. The review is snapshotted, so later search or filter changes cannot silently add recipients. An assignment puts an offer in a customer’s Offers centre; it does not charge them, reserve a Stripe redemption, replace a saved offer, or create a sales lead.",
  },
  {
    title: "Select businesses and review recipients",
    content: "Tenant Search supports individual selection, the current page, and Select all matching businesses. You can remove individual businesses after selecting all matching. The reviewed recipient list is snapshotted before assignment, so later filter changes never expand it. Free and inactive-subscription businesses can still receive Website Design offers; disabled or deleted businesses are skipped.",
  },
  {
    title: "Claim, redeem, and revoke",
    content: "Customers claim an assigned offer from Manager Offers. Replacing a saved promotion for the same service requires confirmation; promotions for other services remain separate. Claiming is not payment. A verified successful payment for the matching promotion marks it redeemed. A Platform Owner can revoke an individual assignment from Tenant 360 or its campaign; this preserves paid history and does not disable a separately eligible public promo code.",
  },
  {
    title: "Export eligible Google Contacts",
    content: "Use Export selected contacts in Tenant Search, or Export eligible contacts from a campaign’s Assignments view. The point-in-time CSV includes only primary owners with current affirmative marketing consent who are not unsubscribed or suppressed. It never sends email, creates CRM leads, or changes consent. Choose a Google Contacts label, import the UTF-8 CSV into Google Contacts, and use BCC for privacy when emailing externally. Refresh an export before a future campaign and process external unsubscribe requests through the existing suppression workflow.",
  },
  {
    title: "Future email and campaign capabilities",
    content: "Automated owner CRM audiences, editable promotional email, consent-aware reminders, promotional QR attribution, conversion reporting, subscription discounts (including a possible first-six-month discount), and other add-on campaigns are future work. They are not enabled by assigning or exporting an offer today.",
  },
  {
    title: "Worked example (illustrative)",
    content: "Campaign: Holiday Website Special. Code: HOLIDAY2027. Regular price: US$499. Fixed discount: US$200. Customer price: US$299. Maximum redemptions: Unlimited. These values are illustrative; live values always come from your configured Stripe Price and campaign settings.",
  },
];

export const websiteDesignPromotionsHelpSearchText = websiteDesignPromotionsHelp
  .map((section) => `${section.title} ${section.content}`.toLowerCase())
  .join(" ");

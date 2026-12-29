---
title: Manager Menu Overview
description: Map of the Manager Portal sidebar (Advanced Management, Employee Management, Website & Pages, Payroll, Shifts, Leaves, Overview) and what each section controls.
---

# Sidebar Structure

The Manager Portal sidebar (`menuConfig` in `NewManagementDashboard.js`) groups every operations tool under high-level sections. Use this as a quick map when answering “Where do I change ___?”

## Advanced Management

- Launches the modal workspace documented in `advanced-management-settings.md`, `advanced-management-operations.md`, and `advanced-management-integrations.md`.
- Covers Services, Products, Add-ons, Resources, Shift templates, Booking management, Payments, Analytics, Stripe/Xero/QuickBooks, Domains, and the Visual Site Builder.

## Employee Management

### Company Profile (`CompanyProfile.js`)
- Manage legal + public info (name, address, slug, phone, website) and upload the logo.
- Select home country/province/state, currency display, tax behaviour (prices include/exclude tax), Stripe enablement, and card-on-file defaults.
- Maintain departments/locations that feed payroll classes, calendar filters, and QuickBooks/Xero mapping.
- Configure booking slug + viewer check to ensure public sites resolve correctly.

### Employee Profiles (`EmployeeProfileForm.js`)
- Add or edit employee records with name, email, role, compensation info, and portal access.
- Assign departments/locations, default services, wages/commission rates, and invite them to the portal (sends onboarding email + OTP login).
- Supports filtering active vs inactive, exporting to PDF, and comparing metrics inside the same frame.

## Website & Pages (`WebsiteSuite.js`)

- Tab launcher with four tools:
  1. **Website Manager** – manage published pages, hero messaging, and quick edits.
  2. **Inline Site Editor** – edit sections directly on the live layout with inspector controls.
  3. **Website Templates** – browse/import preset hero/service/landing templates.
  4. **Visual Site Builder** – full canvas editor with drag-and-drop, global styles, and publish flow.
- Includes fullscreen dialog controls and mirrors the help drawer referenced in the Website Builder guide.

## Advanced Payroll Group

- **Payroll (`Payroll.js`)** – run payroll drafts, approve time, generate summaries, sync to QuickBooks/Xero, and export CSV. (Payroll notifications use the built-in template today; email customization isn’t exposed yet.)
- **Saved Payrolls (`SavedPayrollsPortal.js`)** – archive of finalized runs; reopen to re-export or audit adjustments.
- **Tax (`TaxSetupCard.js`)** – configure tax countries, Stripe Tax registration, and inclusive/exclusive pricing rules.
- **ROE / T4 / W-2 (`ROE.js`, `T4.js`, `W2.js`)** – generate government forms for Canada (ROE/T4) and U.S. (W-2). Pull approved payroll data, let managers review, and export PDFs/CSV.
- **Payroll Raw (`PayrollRawPage.js`)** – raw dataset for power users; includes filters and downloads for reconciliation or custom analytics.
- **Payroll Audit** – audit log for payroll actions and finalized runs.
- **Invoices (`ManagerInvoicesPage.js`)** – billing/invoice history tied to payroll and subscriptions.

## Shifts & Availability Group

- **Available Shifts (`AvailableShiftsPanel.js`)** – view assigned shifts, approve swaps, and open a fullscreen calendar.
- **Available Slots (`AllEmployeeSlotsCalendar.js`)** – real-time booking grid across providers; supports timezone filters and slot editing. In Advanced Management → Slots, select an individual event to act on its artist's calendar. Block time previews the remaining free intervals before saving. Day-wide operations still require a selected artist.
  - **Team** shows artist columns on desktop and a searchable artist agenda on mobile. Hover or focus a short appointment for its details. Press Enter or select the event to open it.
  - From an eligible future slot, select **Book appointment**. The form shows the artist's local time and, when different, the calendar time. Select a service to check availability and see the quoted duration and price. **Change time** opens the existing picker. The selected instant must match the availability result and booking preview.
  - Completed appointments with an outstanding balance and authorized checkout access can open payment review. **Manage payments** opens the history for that appointment. Refunds and cancellations use separate actions.
- **Shift Management (`Team.js`)** – assign shifts, edit teams, enforce break templates, and manage coverage.
- **Time Tracking (`TimeEntriesPanel.js`)** – review clock-ins/outs, approve timesheets, and push anomalies to payroll.
- **Shift Monitoring** – live shift status and coverage view.
- **Fraud / Anomalies** – anomaly highlights for time tracking and attendance.

## Leaves, Swaps, and Audits

- **Leaves (`LeaveRequests.js`)** – approve/deny PTO and track accrual balances.
- **Swap Approvals (`ShiftSwapPanel.js`)** – manager decision center for peer-accepted shift swaps.
- **Attendance Calendar (`MonthlyAttendanceCalendar.js`)** – heatmap of presence/absence per day; download for HR.
- **Audit History (`AuditHistory.js`)** – chronological log of key actions (appointments, payments, integrations) for compliance.

## Overview Cluster

- The “Overview” section bundles shortcuts to Team Activity, Master Calendar, Candidate Funnel, Job Postings, Recruiter Performance, Candidate Search, Feedback & Notes, Recruiter Availability, Recent Bookings, Payroll Audit History, Monthly Attendance Calendar, and Candidate Profile.

## Mobile workspace shortcuts

Open **Customize** on the manager home or **My mobile dashboard** in Settings.
Choose up to ten actions from the server-approved catalog. Search filters the
available tools without changing the selected order. **Appointments & beauty**
is an opt-in layout. Saving updates the account's versioned preferences.

**Booking Calendar** opens Advanced Management → Slots. The authenticated
manager rollout selects Team or the classic view. **Master Calendar** opens
the schedule overview with meeting links. **Booking Availability** opens
Service Slot Assignment, **New Appointment** opens the existing client booking
form and **Client Bookings** opens the appointment list.

The manager home reuses pending offer and shift-swap counts. AI shortcuts
require the existing assistant eligibility check. On employee home a current
service assignment identifies booking providers. Personal availability and
Employee AI use their existing effective grants.

On phones, manager quick actions show the icon, title and any positive
pending count. Descriptions remain in Customize and on wider cards. The
editor uses its available width for the preset rows. At 900px and above it
fits five presets in one row. At 570–899px it uses three and two. At
380–569px it uses two per row with the last preset spanning the row.

AI Approvals uses the existing manager and employee approval pages. The
manager count comes from the selected layout's preferences response. The
employee and recruiter home routes share the employee permissions request
with `include_dashboard=1`. An eligible artist needs a current employee
write connection to review requests. Both aliases open the employee review
page. Leaving the review page and returning to home reloads the count,
including when the browser restores home from its history cache. No polling
or separate badge endpoint is required. The employee assistant page also
honors the server review decision. A pending request alone cannot expose
review actions after the last write connection is disconnected.

## AI Copilot Surfaces

- **AI Website Assistant** – Inside the Visual Site Builder help drawer (`WebsiteBuilderHelpDrawer`). Managers describe their studio/service and the assistant drafts hero copy, sections, FAQs, and SEO text ready to paste into the builder. Only available to users with manager access to `/manager/website/editor`.
- **Onboarding Checklist** – Dashboard widget (“Getting started”) and dedicated page at `/manager/onboarding`. Generates a 2–3 week rollout plan (Day 0, Day 2, etc.), lets managers mark tasks complete, and can regenerate if the rollout changes.
- **Attendance Summaries** – Dashboard widget (“Attendance summary”) plus detail view at `/manager/attendance-summaries`. Weekly digests analyse ShiftLog data (missed breaks, late clock-ins, overtime) for compliance-ready narratives.
- **Payroll Explanations** – Appears inside the payslip modal (`PayslipModal`) under Payroll → history. When a payroll run finalizes, the assistant explains why net pay changed (e.g., CPP ceiling reached, overtime spike). This note is manager-facing; employee PDFs remain unchanged.

## Settings

- The Settings item routes to `SettingsPage` → the tabbed experience we documented earlier (Workspace, Profession, Embed, Reviews & Tips, Artist Visibility, Client Video, Stripe Hub, Checkout, Xero, QuickBooks, Integrations, etc.).

## Zapier

- The Zapier entry opens the integration page for Zapier API keys and event hooks.

## Billing & Subscription

- The Billing & Subscription entry opens Settings → Billing & Subscription for subscription status, seats, and billing portal access.

# Manager / Employee Dashboard UI Theme Source of Truth

Last updated: 2026-04-16

This note documents the current UI direction for the manager and employee dashboards after the enterprise-style visual polish pass.

## Purpose

The dashboard UI should feel calmer, more premium, and more enterprise-grade without becoming visually noisy.

Primary goals:
- Consistent radius across manager and employee dashboards.
- Theme-aware colors across page headers, cards, filters, forms, calendars, dialogs, drawers, and chips.
- No legacy pure-white form islands inside themed pages.
- No overly rounded pill shapes except where intentionally small status chips need a pill treatment.
- Reusable themed date/time picker behavior instead of native browser pickers.

## Compact Manager Workspace

- Phone and tablet layouts use an account-owned quick-action arrangement from
  the backend dashboard-preferences contract.
- Presets and reordering change presentation only. Never derive authorization
  from a saved shortcut or expose an action absent from `available_action_ids`.
- Managers and delegated employees share the compact shell, but labels and
  actions must reflect the delegated account's current grants.
- Workforce cards may be shown as a separate operational group; do not duplicate
  the same action again in Quick actions.
- Workspace Settings keeps the mobile-dashboard editor collapsed by default and
  shows a concise current-layout summary. When expanded, presets, ordered quick
  actions, available tools, and workforce controls use visibly bordered sections.
  Wide screens use denser multi-column layouts while phones retain single-column
  controls and touch-friendly targets.
- The longer Cancellation & Reschedule, Time tracking, Dispatch tracking, and
  Interview reminders panels also start collapsed with truthful status summaries.
  Expanding or collapsing a panel does not reset unsaved field state; Dispatch
  remains independently collapsible inside Time tracking.
- The compact navigation drawer uses a clear workspace header, a search field,
  minimum 44px navigation targets, restrained active states, and the established
  theme tokens. Search filters only the already-authorized navigation model.
- Keep the desktop information architecture intact unless a task explicitly
  authorizes a wider navigation redesign.

## Theme Files

Primary theme entry points:
- `src/theme.js`
- `src/themeV2.js`

Shared UI wrappers/components:
- `src/components/ui/ManagementFrame.js`
- `src/components/ui/SectionCard.js`
- `src/components/ui/ElevatedCard.js`
- `src/components/ui/ThemedDateField.jsx`

Calendar theme CSS:
- `src/pages/sections/manager-calendar.css`
- `src/components/calendar-enterprise.css`

## Radius Standard

Default dashboard radius target:
- Main cards/containers: `6px` effective radius.
- Inputs/selects/buttons: `6px` effective radius unless a component has a strong reason to differ.
- Small status chips/badges: max `6px` unless a compact pill is intentionally required.
- Calendar event pills: `6px` max.
- Popups/dialogs/drawers: should look structured, not bubble-like.

Implementation rule:
- Prefer `theme.shape.borderRadius` and small MUI multipliers.
- Avoid new hardcoded radius values above `6px` in manager/employee dashboard surfaces.
- If old code uses `borderRadius: 2`, `3`, `20px`, `999px`, or similar, convert it to a smaller theme-aware value unless it is intentionally a circular avatar/icon.

Allowed exceptions:
- Circular avatars.
- Round icon buttons where the shape is semantically circular.
- Intentional profile/image masks.

## Color / Theme Standard

The dashboard theme is selected from the existing theme picker. Main themes such as Cool Blue and Sunset should feel cohesive across the whole page.

Rules:
- Use `theme.palette` tokens and alpha helpers instead of raw legacy white backgrounds.
- The page shell, page headers, cards, filter bars, and form interiors should use subtle theme-tinted surfaces.
- Avoid isolated pure-white blocks inside themed screens unless contrast requires it.
- Form controls should inherit themed background/border styling from the central MUI theme.
- Disabled states should remain readable and should not look like broken contrast.
- Status colors must stay functional: green for healthy/available, amber/orange for attention, red for risk/destructive, blue/neutral for information.

Current direction:
- Page headers use a soft theme-aware gradient.
- Section containers use a subtle tinted surface and border.
- Inputs/selects use a light themed fill with theme-aware borders.
- Dialogs/popovers should be opaque enough that underlying page content does not visually bleed through.

## Status Chip Contrast Contract

Manager-facing status chips, badges, and readiness pills on light or tinted surfaces must not rely on default MUI semantic chip colors alone.

Rules:
- Do not render light or white text on pale green, pale yellow, pale blue, or pale gray chip backgrounds.
- For manager/admin chips, explicitly set all three:
  - foreground text color
  - background color
  - border color
- Use dark readable text for semantic light-surface chips:
  - success/ready -> dark green text on pale green
  - warning/needs setup -> dark amber text on pale amber
  - info/available -> dark blue text on pale blue
  - external-confirmation/neutral -> dark slate text on pale neutral
- Do not use color alone to communicate meaning. Labels such as `Ready`, `Needs setup`, `Available`, and `Confirm in EasyPost` must remain readable without relying on hue interpretation.
- If a chip sits inside a tinted card, help dialog, alert, or drawer, verify readability at:
  - 100% zoom
  - 125% zoom
  - 150% zoom
- When new semantic chips are added to manager UI, prefer a local chip contract/helper instead of ad hoc `color=\"success\"` or `color=\"warning\"` usage.

Current reference implementation:
- `src/pages/sections/management/EasyPostShippingSettingsPanel.js`

Reason:
- Theme overrides can make default semantic chip foregrounds too light for pale-surface status rows and help dialogs.
- Explicit chip contracts prevent recurring low-contrast regressions like unreadable readiness/status labels.

## Manager finance document lists

Estimates and Quotes share `src/pages/finance/components/FinanceDocumentLayout.jsx`.
The layout follows the available workspace width. Below 901px each row stacks
into a card with its own actions. Expanded views scroll within a named region
so the action column cannot cover the timeline. The same action handlers serve
both views. Estimate amounts use the document currency code and tabular digits.
Only matching, nonempty normalized names and emails share a contact display.
The existing conversion checks remain authoritative.

Expenses and Month-End use the same wrapping toolbar for filters and actions.
Keep the date fields compact, the search field visible and buttons readable.
Use the local semantic chip styles for named statuses in both themes.
Estimate status and secondary indicators share one aligned width and a 28px
minimum height. Let longer labels wrap and keep invoice details below the stack.
Check long labels, pagination, menu visibility and keyboard focus at 320px
as well as desktop widths. Compare requests with fictional records before release.

## Date / Time Picker Standard

Use the shared picker wrapper for dashboard date/time fields:
- `ThemedDateField`
- `ThemedMonthField`
- `ThemedTimeField`

Do not add new native browser fields in dashboard pages:
- Avoid `TextField type="date"`.
- Avoid `TextField type="time"`.
- Avoid `TextField type="month"`.

Why:
- Native browser pickers ignore much of the app theme.
- They create inconsistent calendar/time dropdowns across manager and employee dashboards.

When replacing legacy fields:
- Preserve the same `name`, `value`, `onChange`, `required`, `fullWidth`, and label behavior.
- The shared wrappers emit normal `event.target.name` and `event.target.value` shapes for compatibility.

Known fixed areas include:
- Shift Management date/time fields.
- Employee availability date/time fields.
- ROE Last Day picker.
- Advanced management campaign/slot-related date pickers.
- Payroll/time tracking/reporting filter date ranges where already migrated.

## Manager Home calendars

Signature Manager Home uses the authorized dashboard actions for Booking
Calendar (`/manager/advanced-management?panel=slots`) and Employee Shift
Calendar (`/manager/team`). These links are independent of saved shortcut
ordering. The Master Calendar shortcut still opens EnhancedMasterCalendar for
the organization's overview. Existing appointment data is reused. The links
need no extra scheduling requests or workforce totals.

## Shift Management

The manager route `/manager/team` uses `src/NewManagementDashboard.js` and `src/pages/sections/Team.js` for Classic and Signature. Team Week and the workforce Calendar display Monday through Sunday. FullCalendar uses `firstDay: 1` for this route. Team Day uses employee-local time, and phones show an employee agenda for the selected day. Calendar retains its existing drag, resize and confirmation workflows.

The team views in `src/pages/sections/management/TeamSchedule.jsx` use the existing `/automation/shifts/range` feed. The weekly total counts each assigned, accepted, in-progress or completed work shift once, in its employee-local start week. An overnight shift can appear on two dates. Scheduled instants take priority over clock punches. The elapsed duration includes breaks and accounts for DST. This is a planning total. Worked and payable hours come from the existing attendance and payroll workflows.

Only shift-linked leave appears. Select one employee to display their existing availability without querying each employee in the roster. A blank cell means no matching shift in the view. Check availability and leave separately before assigning. Records with only clock punches and no scheduled interval are excluded from the scheduled totals.

Team Week and Team Day show Department, Select Employees and Assign Shift
together above the schedule. The shared manager picker in
`src/components/manager/EmployeePicker.jsx` filters names without changing
selected IDs. Select All Filtered adds matching employees to the selection.
Clear Selection leaves no employees assigned. Clicking Assign Shift with
an empty selection opens the picker. The assignment form still requires
explicit selection. The separate shift summary
search still includes dates, status and notes. Changing departments clears
the selection. Manual and recurring submissions use the existing assignment
handler.

Manager bookable Team View uses the same picker with a separate employee
selection. All employees and multi-employee views use the viewer timezone.
A single selected employee uses the existing provider timezone rule and
single-employee day action checks. Team options retain activity, density
and working hours. The team grid initializes when the viewport is measurable,
keeps all 24 hours available and preserves manual scrolling on refresh.
Only manager labels change. Customer-facing terminology and booking IDs
remain under their original contracts.

Selecting an empty cell prepares the existing assignment form for one employee and date. The roster filters remain independent of this draft. The existing Submit Shift action and server checks remain responsible for creation. Team schedules do not calculate payroll or costs.

The approved candidate is `b4fa8b761ff3fbd94fb6f6c3e74d2bb03df8e4ed`. Its verified Windows source archive and patch are under `Schedulaa-Recovery/Shift-Management-b4fa8b761ff3`. Follow `RESTORE.md` there for a source restore, then apply the subsequent release corrections from Git history. For production rollback use the existing release guard, confirm the live revision and prior deployment, and restore the toolbar-only frontend `392f5f5cb2b6ee5caedb78f00165ce03ef3b8c4d` from `dep-dcpj37gae00c738rvja0`. No database rollback is required.

### Smart Shift and manual assignment

The Smart Shift follow-up `9b2e399e65efb72a96532329301767cd755ebd75` and final range corrections build on the workforce release `285b6b7791699cd39a9eb663643e3bcfe5c6ed91` (Render `dep-dcpjg88ae00c738t4030`). This is the immediate frontend rollback target. Verify the exact live SHA and deployment ID in the final Render guard record before rollback. The Windows recovery folder `Schedulaa-Recovery/Smart-Shift-9b2e399e65ef` contains the reviewed follow-up patch and restore instructions. No database changes are involved.

Smart Shift starts on the current Monday and ends on Sunday. Start and end dates determine the inclusive duration and the request. The 1, 4, 12 and 52 week shortcuts set the end date relative to the chosen start. A manual date change immediately updates the displayed duration. Weekly payroll and Smart Shift use Monday-based workweeks independently of the calendar presentation.

Assign Shift still submits the existing single, multiple or recurring assignment form. The dialog shows the submission roster. Smart Shift uses `SmartShiftPlannerPanel.jsx` and `smartShiftPlanning.js` for Planning & Employees, Coverage Requirements and Review & Apply. The team selector starts with everyone in scope. An explicit empty selection prevents generation. Fill Gaps further narrows the eligible employees to those below target in the loaded schedule.

The submitted availability switch filters the pool by active rules and available exceptions in the period. The server always checks the requested hours, exceptions, leave, overlap and weekly limits. A failed availability read remains unknown and can be retried. A missing match may reflect hours, dates or location. The service returns a leading rejection reason per uncovered seat, so the planner cannot infer each employee's individual cause from that result.

Smart Shift uses three independent sections with numbered headings, theme-aware semantic labels and a responsive coverage grid. Planning Period and Choose your team share a row when space permits. The Apply Selected button requires applicable suggestions. The regular workforce calendar retains its own controls below the planner.

Set Team Availability identifies excluded staff and occupied weekdays, then requires confirmation for new recurring rules. The default includes employees without rules or exceptions. The planner sends each employee's selected days together to `POST /api/smart-shifts/availability-rules/bulk`, with up to 700 employee-day pairs per request. This is a request size, not a team size limit. The review includes all selected days and the exact approved write set. The server checks the current records again. Existing coverage stays in place.

The frontend sends batches sequentially, reports progress, and stops at the first unconfirmed batch. Earlier committed batches remain saved. Reload and review availability before retrying. No automatic retries or fallback to individual writes. Deploy the additive API first, then the frontend. To roll back, restore the previous frontend before removing the bulk endpoint. Individual and employee availability workflows retain their current contracts.

Review totals refer to the generated period. Week counts use the same Monday-first dates as Team Week. Selections may span filtered or hidden groups. Already applied counts refer to the current run. Missing coverage counts requested seats without generated suggestions. Saved run details omit requested coverage, so historical requested and missing counts display as unavailable.

## Calendar / Event Badge Standard

FullCalendar and calendar-style badges must not use large pill radii by default.

Rules:
- Calendar events: `6px` radius.
- Availability chips like `Available`: `6px` radius.
- Leave/booking/meeting calendar event labels should be compact and readable.
- Keep event colors theme-aware but status-readable.

Main files:
- `src/MySetmoreCalendar.js`
- `src/pages/client/EmployeeAvailabilityCalendar.js`
- `src/pages/sections/AllEmployeeSlotsCalendar.js`
- `src/pages/sections/manager-calendar.css`
- `src/components/calendar-enterprise.css`

## Dialog / Drawer / Popover Standard

Dialogs, drawers, and popups should be readable above the page.

Rules:
- Dialog paper should use a solid or near-solid themed surface.
- Backdrop can be dimmed, but the dialog itself should not be transparent enough to show underlying text.
- Popover menus/date pickers should use the same theme surface as cards/forms.
- Keep z-index behavior standard through MUI unless there is a verified layering bug.

## Navigation Standard

Manager sidebar behavior:
- Opening a child route should keep the parent group open.
- The active highlight should stay on the actual selected child route, not jump back to the parent.
- Switching between child routes in the same group should not visibly close and reopen the group.

Employee top tabs:
- Keep tab radius and color aligned with the dashboard theme.
- Avoid oversized pill tabs.

## Training Module UI Direction

Training pages should follow this same dashboard system.

Manager Training:
- Library, Collections, Quizzes, Training Sets, Assignments, Progress should use the shared theme radius and tinted surfaces.
- Asset cards should include visual thumbnails/previews when available.
- Archived assets should move out of the default Library view and remain restorable from archived filters/views.
- Hosted video remains visible as future-gated but disabled.

Employee My Training:
- Use visual item cards with thumbnails where possible.
- Keep item status simple: Not started, In progress, Completed.
- Do not add LMS-heavy visual noise.
- Keep video behavior honest: opening an external video can mark started, but full watch verification is not claimed.

## Implementation Rules For Future UI Work

When adding or editing manager/employee dashboard UI:
- Start from `ManagementFrame`, `SectionCard`, and MUI theme tokens where possible.
- Prefer `sx` with `theme` values over hardcoded colors.
- Keep radius at or below the dashboard standard unless there is a clear exception.
- Use `ThemedDateField` / `ThemedTimeField` for all date/time UI.
- Check popovers/dialogs for opacity and contrast.
- Check status chips for readable text contrast.
- Run `npm run build` after broad UI changes.

## Intentional Non-Goals

This polish system does not change:
- Payroll formulas.
- Scheduling behavior.
- Leave workflows.
- Training assignment/progress logic.
- Booking logic.
- Backend APIs.

This is a frontend visual consistency layer only.

## Signature, Stage 1

Classic remains the default. The local preview uses the existing authenticated React routes, MUI theme and dashboard components. The candidate adds no dependency, database field, background job or production activation. The review adapter and synthetic data live outside the application.

### Scope and control

- `src/App.js` supplies the current route, session and API client to `SignatureBoundary`. Both designs keep the same React provider and route tree. The scoped theme derives from the existing palette, typography, direction and breakpoints. A neutral surface, navy navigation, orange focus and selection accents and blue actions define Signature. Public, embedded, custom-domain, client, admin and website editor routes retain Classic.
- A deliberate local bootstrap sets `window.__SCHEDULAA_SIGNATURE__` to `{ enabled: true, disabled: false, companyId: 21, userId: 7 }` with the actual positive integer IDs for one account. An existing authenticated `/auth/me` lookup must match both IDs. No configuration means no preview lookup or switch. Invalid configuration, missing authentication, an identity mismatch or failed verification selects Classic. The existing app still handles authorization.
- A verified account starts in Classic. The header switch updates in-memory presentation only. The choice follows the current session across workspace routes and clears on reload. Changing settings or roles does not write a theme preference. All business authorization stays with the existing permission and API layers.
- To fall back immediately, set `window.__SCHEDULAA_SIGNATURE__ = { disabled: true }` and dispatch `window.dispatchEvent(new Event("schedulaa:signature-config"))` in the same document. This removes the switch and restores Classic styling. An already open home view can remain mounted to protect an unfinished draft. No reload is required. A future central control would need a trusted configuration source and propagation to each browser. This local mechanism controls presentation only.
- Keep the same mounted frame and dialogs across variants. Changing the component type, using a theme-dependent key or navigating to a new route can discard input state. The regression suite includes a real shortcut editor draft.

### Operational surfaces

- The manager home uses the saved layout, ordered action IDs, server-provided availability, delegated view keys, existing action handlers, real notification counts and the original editor. Business setup opens Operations Launcher. Existing users retain custom order and the ten-action limit. Pending approvals, offers and swaps use existing data. The employee home uses current permissions, existing My Time and calendar routes, assigned work orders and the existing payroll setup card. Clock actions and shift management remain inside My Time.
- The desktop manager drawer and employee home sidebar use the existing navigation lists. The tablet layout retains drawers. The phone home dock uses authorized shortcuts from the selected preset and the existing More menu. The dock yields to dialogs and focused inputs. Individual modules retain their own navigation and workflow.
- Appointments & beauty uses Booking Calendar and Clients. Services & retail uses Product Orders and Products. Contractor & field uses Work Orders and Dispatch. Team & shifts uses Shift Management and Employees. Balanced uses Master Calendar and Clients. Custom uses the first two permitted operational actions in saved order. The employee dock uses My Time and Calendar. The existing provider flag controls the booking-specific label. AI actions remain in authorized shortcuts, with positive pending counts surfaced on home.
- The UI does not derive appointments, payment balances, employee eligibility, calendar eligibility or customer visibility from display preferences. The calendar, checkout, payroll, Google integration and AI approval components keep their existing contracts. The local preview exercises routes and display, with no real action execution.

### Recovery

Return to Classic through the switch or local fallback. For source rollback, revert the Stage 1 presentation commit in a separate integration branch and retest. Keep the Phase 5.5E integration and Platform Health history. Production publication and production rollback require separate review.

## Signature Stage 1.1 · Today

Classic, account verification, the single-user opt-in and the local fallback event remain as described above. The Stage 1.1 React candidate and its read-only Flask companion are independently reviewable. The dashboard requests data only for a verified Signature workspace. An absent companion returns an unavailable state, with no inferred counts. No schema, subscription, permission or background configuration changes are required.

### Data contract

- `GET /api/workspace/today?workspace=manager` requires an active company manager. The employee variant returns the actor’s assigned appointments and own shift rows. Tenant and employee IDs come from the authenticated session. A conflicting company header is rejected. The client checks the response against the verified scope before display.
- The endpoint uses the account timezone, falling back to the company timezone and UTC, with the existing local-day bounds and booking UTC interval helpers. It returns booked and completed visits intersecting the local day, including overnight visits. Cancelled and no-show visits are excluded. It applies Artist Visibility to staff and omits customer contact, notes, payment fields and management links. The appointment query eagerly loads only the identity and service fields needed for display.
- Today is a snapshot. The React view uses the server timestamp, existing booking date conversion and half-open intervals for current appointments. Remaining counts future booked appointments. A timed interval indicates a scheduled visit in progress. It does not report confirmed attendance. There is no polling. Re-entering the page, switching on Signature or a manual retry requests a new snapshot.
- Manager rows open the existing Slots view with the selected date and provider. Employee rows use the existing personal calendar. The dashboard does not execute booking actions. Shift state reflects the existing clock source and status. My Time owns all punch actions. The existing work-order page supplies at most three matching jobs from the first ten entries, filtered by the assignment timezone.
- Appointments & beauty, Balanced and Services & retail can show appointments when Booking Calendar is available. A customized workspace can show them when Booking Calendar is selected. Contractor & field and Team & shifts prioritize authorized operational destinations and do not request team bookings. No team sales, staffing or dispatch totals are inferred. Existing pending counts, limits, custom ordering, drawers and both roles retain their existing permission sources.

### Emergency control design

For a future pilot, serve a trusted, short-lived design policy with the existing authenticated bootstrap. Require a matching company and user, a valid expiry and a globally enabled release. Treat missing, expired or malformed policy as Classic. A central emergency override must take precedence over the allowlist and local choice. Deliver policy invalidation through an existing authenticated event channel where available. Recheck on foreground and navigation, and fall back on expiry if invalidation cannot arrive. The current local event can switch a mounted page immediately. Cross-device propagation and expiry still require a separately reviewed integration. Keep any in-progress forms mounted. Do not store the flag as a user layout preference or use it to grant access.

## Signature Stage 2A · Authenticated navigation and freshness

The current release candidate is local. Classic remains the default. The existing tenant and user preview verification, session-bound visual choice and local fallback remain in place. The original dashboard preferences and server access checks are authoritative.

### Navigation and appearance

- WorkspaceShell keeps the same routed children mounted while the design changes. The existing manager dashboard owns its navigation. Standalone management pages reuse that same drawer in navigation-only mode. Employee and recruiter pages use the existing RecruiterTabs configuration with the signed-in employee's grants. Neither shell implements a second authorization system.
- Desktop sidebars support collapse and expansion. The existing menu entries and role-switching controls remain available through the account panel. The phone dock uses the existing authorized manager shortcut resolution or the employee calendar and My Time. It is limited to suitable workspace pages. Editing, checkout and calendar workflows retain their own controls. The dock yields to modal surfaces, focused inputs and short landscape viewports.
- Signature uses the existing palette and mode with navy navigation, orange accents and a blue operational primary action. The selected preset determines the emphasized action. Saved ordering and the ten-action limit are unchanged. A single positive approval count is visible at a time as the shortcut group expands or collapses. Both designs share the same customization editor and form state.
- The preview is scoped to the authenticated manager and employee workspace. No public, website editor, client or Platform Health style rollout is included.

### Today data and freshness

- The read-only Today endpoint selects only the necessary appointment and shift columns. Joins constrain staff, services and clients to the authenticated tenant. The employee filter uses the authenticated identity. Artist Visibility is applied before returning names and services. The local day is determined by the existing UTC bounds and interval helpers. The response includes the next local midnight as an instant for daylight-saving-safe rollover.
- A visible dashboard reads on entry, on a return from a workflow, on visibility restoration, on browser back-forward cache restoration, after reconnection or manual refresh. The existing slots and booking events and successful scheduling mutations invalidate the snapshot. The optional browser channel sends a signal only between tabs of the same verified account. It carries no appointment or client data.
- Short bursts are combined over 120 ms. Superseded responses are aborted and ignored. Recomputed appointment status uses the server snapshot plus elapsed time. A one-shot timer advances the display at the next scheduled start or end, with a new read at local midnight. There is no recurring server poll. Last updated refers to the last successful snapshot.
- Scheduled intervals do not confirm attendance or completion. Another user's external changes require a refresh, visibility transition or return to the dashboard. The current implementation is not a remote multi-user event subscription. Work orders remain limited to three matching assignments among the first ten returned records. An empty recent list does not establish an empty day.

### Emergency fallback

The optional local policy `window.__SCHEDULAA_SIGNATURE_POLICY__` accepts `{enabled: true, expiresAt: <epoch milliseconds>}` in addition to the existing verified opt-in. Invalid, disabled or expired policy forces Classic. The fallback event is `schedulaa:signature-config`. The policy is rechecked on page visibility and restoration and at expiry. A policy alone never grants workspace access. The preview demonstrates this by applying a disabled policy while the customization dialog is open.

Central distribution would require an approved, trusted policy source and invalidation mechanism. No production setting or external configuration contract is added. To undo this stage use the local fallback, or revert the Stage 2A presentation commit on a separate review branch. The backend projection and midnight field are separately reversible.


## Signature Stage 2B · Booking workspace

Classic remains the default. Signature uses the verified account and company opt-in, existing preview switch and emergency fallback from Stage 2A. Switching leaves the same booking form, source data and route mounted. Existing preferences, filters, permissions and saved shortcuts remain authoritative.

- The existing manager dashboard opens Slots at `/manager/advanced-management?panel=slots`. `ManagerSlots` selects the pilot only from the authenticated manager and `booking_calendar_pilot` response. The legacy calendar remains available elsewhere. The separate Master Calendar remains the team schedule and meeting view. Employee Calendar uses `/employee/dashboard?tab=calendar` and the personal feed.
- `components/signature/BookingSurfaces.jsx` provides scoped MUI styles for headings, controls, tables, summaries and dialog papers, including portals. Signature colors follow explicit booking or slot status. Empty time is never treated as available. The calendar uses the existing FullCalendar and Team views, day/week/month navigation, density preferences, artist filters, grouped events and exact Team geometry.
- The availability editor retains existing permissions and server previews. Block time requires eligible free capacity, Edit and Close. The agenda rejects a touch if its event, artist, availability, appointment identity or instant changes before activation. Keyboard activation and ordinary clicks continue to use the current event.
- The contextual new appointment flow preserves the original slot hint and server preview. Confirming requires matching provider, service, availability, local date, timezone and UTC interval. Review shows the returned duration, price when present and selected payment requirement. No pricing, payment or permission policy is inferred from appearance.
- Client Bookings and payment appointment labels use the existing `bookingLocalDateTime` helper. Manager edit choices use `slotOccurrenceLabel` to avoid spurious repeated hours from older browser timezone data. This shared correction applies to both designs. The provider-local date and canonical UTC instant remain distinct. Historical Vancouver transitions and Toronto repeated hours are retained.
- The employee sidebar and drawer reuse shortcut icons. An artist with no recent jobs sees no empty work-order message. Actual assignments, errors and authorized navigation remain available. The feed only represents the existing limited recent-job window.
- Stage 2A local invalidation and manual refresh remain in use. There is no new cross-user subscription or polling. Screen-level authorization depends on the same server contracts as before.

The review-only adapter, fictional fixtures and keyboard shortcuts live outside the application. No production flag, database migration or infrastructure change is part of this candidate.

## Signature Stage 2B.1 · Booking result and checkout

The calendar opens the existing ClientBookingView. Signature displays confirmation within that dialog and keeps the draft mounted while reviewing. The result uses the selected slot, the reviewed quote and the actual server response. The View appointment action needs a matching appointment ID, availability ID, artist, instant and current authorized catalog entry. Returning closes the booking flow without changing the selected calendar date. Reschedule and reassignment temporarily hide the underlying details dialog in Signature.

The single-booking response can establish creation, a payment requirement and a payment URL independently. Its current contract supplies no customer delivery result. Only an explicit customer delivery outcome can support a sent message. An absent outcome is unconfirmed. A missing URL disables the link controls. Clipboard failure leaves a manual link. The fixture uses a non-payable example address. Existing package and grouped booking paths remain separate. Successful book-client and booking-draft/create writes invalidate the local Today snapshot. Cross-user booking changes still require a supported refresh trigger.

Checkout on narrow Signature screens starts with the selected day. The payment filter uses actual statuses, and balances use resolved amount and currency contracts. Calendar access remains available. The manager payment dialog checks the existing Stripe status on opening and explains explicit disconnection. Offline eligibility and existing payment safeguards remain in force. A failed status lookup leaves eligibility to the server. No timer was added.

Signature uses the full-week agenda through 1199px. Classic retains its existing breakpoint. Manager appointment editing uses provider wall-time strings, the authoritative booking helper and explicit repeated-hour labels. A browser-local date must not normalize a valid provider time. Calendar rescheduling shows the provider zone and the manager calendar time when applicable. The booking API and timezone storage rules are unchanged.

## Signature Stage 2C · Shared workspace presentation

Classic is the default. The existing verified Signature boundary still controls opt-in, identity, account changes and immediate fallback. The new workspace presentation layer composes MUI slot overrides with existing theme callbacks and keeps host defaults, variants and mode. It applies inside the authenticated manager and employee workspace, including MUI portals. The current workspace shell owns the navigation and route guards. No document-wide styles, additional providers or new application settings are required.

Use the shared theme for controls, typography, tables, forms, menu surfaces, dialogs, status elements and loading states. ManagementFrame and FinanceMetricCard use the scoped theme marker to simplify their headings and surfaces. Service Management uses readable minimum widths for the name and category columns, retaining grid scrolling and its existing actions. Payment filters wrap within the available space. No controls or fields are removed.

Specialized booking and calendar views retain their existing layout overrides. Public pages, tenant websites, the Website Builder and internal administrator routes stay outside the workspace treatment. Keep permission decisions, requests, hooks, payloads, calculations, booking time handling and navigation in their existing modules. A presentation rollback reverts only the Stage 2C commit on a clean branch. Use the existing preview switch for immediate visual fallback without resetting drafts.

The review package includes source inventory, browser observations and the before-and-after comparison. The inventory records source hashes and syntax-level calls, handlers, guards and controls. It is an audit aid. Dynamic requests, runtime permissions and provider behavior require additional workflow tests.

## Final Signature release · Global default

The release build defaults to Signature for eligible manager, employee and recruiter workspaces across companies. The existing authentication gate and the verified /auth/me account remain authoritative. The local company selection must match the verified company when one is set. The company and user IDs scope the Today snapshot and its local invalidation channel. The design switch has no authority over route permissions, subscriptions, Team Calendar eligibility or employee AI access. Classic stays available in the header. The in-memory choice belongs to the verified session and switching retains mounted drafts and saved shortcut preferences.

The default release uses the same-origin /static/signature-policy.json with enabled set to true. Missing, invalid, unavailable or disabled policy gives Classic. The browser checks it on workspace entry, page restoration, visibility and the existing schedulaa:signature-config event without polling. A disabled window policy immediately restores Classic on that event. REACT_APP_SIGNATURE_DEFAULT=classic provides a build-time override. For a global emergency, serve the same static policy with enabled set to false through the existing frontend publication process, or restore the preceding frontend deployment. Already-open tabs apply a changed file on the next supported refresh event. Switching from the header applies immediately. A separate scoped preview configuration remains available for isolated testing only.

Client booking lists use the existing desktop table and a narrow list with provider, service, local time, status and the same action handlers. Appointment details share the original occurrence labels, cancellation checks and tenant branding. Checkout uses the server currency contract for the dialog and the payment request, with the legacy top-level currency only when no contract exists. Missing or unresolved currency prevents online creation. Offline verification continues to use its own existing endpoint. The fallback amount comes from a resolved outstanding balance only when the server has omitted its base amount.

The public application host proxies the /static/ asset namespace. The original root policy was reachable at Render and returned 404 on app.schedulaa.com. The client now reads the policy within /static/ on the same origin. Verify the public URL separately from the Render origin after publication. Verified staff records with legacy titles use the staff identity fields from /auth/me alongside the existing workspace and company gates.

Deployment requires the integrated backend first. Its authorization and dashboard endpoints must be live before the frontend is published. No migration is needed. Keep the prior Platform Health and Worker fixes in the release base. Revalidate the feature flags and service identities before publication.

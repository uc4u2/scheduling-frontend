## Timezone Standards (Frontend + Backend)

### Shared components
- Use `components/TimezoneSelect` for all timezone inputs. It includes:
  - Detect my timezone (Intl.DateTimeFormat().resolvedOptions().timeZone)
  - Searchable list based on the curated top 60 (IANA) in `constants/timezones.js`
  - Free entry for any valid IANA string (no blocking on the top list)

### Forms covered (and future)
- Already using the shared selector: Login, Register, Add Team Member, Checkout dialogs.
- New/updated forms must use the same selector; avoid hard-coded arrays.

### Display rules
- Keep the existing contract: UI shows full ISO with offset, API payloads stay local strings.
- Invitation/booking pages should show dual display when possible (slot TZ + viewer TZ); Candidate Intake now does this with a picker.
- Email SDR stores operational timestamps in UTC. Reply Engine, campaign
  workspace, message lifecycle, suppression, provider-health, and recent-event
  timestamps must render through `formatDateTimeInTz(...)` using
  `getUserTimezone()`. Legacy timezone-less Email SDR API timestamps are UTC,
  never browser-local input. Show the resolved IANA timezone with the formatted
  value so administrators can distinguish local display time from UTC storage.

### Backend rules
- Accept/validate any IANA timezone; do not restrict to the top list.
- Always return `timezone` alongside date/time fields. Fallback order: browser TZ (if provided) → stored user/company TZ → UTC.
- Inputs remain `{ date:"YYYY-MM-DD", start_time:"HH:MM", end_time? }` with a `timezone` string for context; server re-attaches zone.

## Selected-day calendar contract

- With one employee selected, Booking Checkout and Team Availability use that employee's effective
  availability timezone for FullCalendar rendering, Today, selected-day cards,
  availability summaries, and keep-range/close-day mutation dates.
- The effective availability timezone resolves employee -> company -> UTC and
  is returned by the recruiter API as `effective_timezone`.
- With All Employees selected, the calendar keeps its existing browser-local
  display behavior and availability mutations remain disabled.
- Offset-bearing appointment timestamps must be converted with timezone-aware
  library support. Do not truncate an ISO timestamp or reinterpret it as a
  browser-local wall time to derive an employee-local date.

### Advanced Management → Slots and Team

Use the viewer's calendar zone for the team display and the selected provider's
effective zone for a single artist. An individual event retains its original
offset-bearing instant, provider-local action date and availability identity.
Changing the display zone never changes that instant. The contextual booking
form shows both zones when different, with both dates when they cross midnight.
Use the shared occurrence label for repeated hours and the bundled IANA rules
for Vancouver. The booking preview must match the selected UTC start, zone
and availability ID before confirmation.

### Defaults
- Default to browser-detected TZ when available, otherwise stored user/company TZ, otherwise UTC. Never auto-change existing stored TZ.

### Helpers
- Use `getUserTimezone()` and datetime helpers for ISO building/formatting; avoid hard-coded `"America/*"` strings and `toISOString().slice()`.

### Why this is safe
- Broadens selection without changing the time handling contract.
- Keeps IANA strings end-to-end; no moment-style offsets or custom abbreviations.

## Public appointment slot identity (Phase 1A.2)

The provider-owned local date/time and offset-bearing `start_utc` together
identify a selected customer appointment. The server resolves provider ->
company -> UTC and validates the selection against its availability. Preserve
`date`, `start_time`, `start_utc`, `end_utc`, `timezone` and
`availability_id` through both public booking entry paths and the cart.

- Provider-specific selection keys use UTC when supplied, with an
  availability-ID and local-field fallback for historical responses.
- All-provider grouping retains its UTC key. When a provider's local time has
  two possible offsets, the option shows the offset of the supplied instant.
- Service cart identity includes the provider and canonical instant, so the two
  occurrences of a repeated wall time can coexist. Older cart lines use their
  availability ID and local fields when no UTC value is available.
- Availability cart-conflict requests and direct/hosted Checkout payloads
  preserve the same fields. The server validates identity and decides whether
  a legacy wall time can be safely resolved.

The historical provider-calendar timezone preference and management
selected-provider/viewer-time rules continue to apply.

## Booking Review, Checkout and Confirmation (Phase 1A.4)

- Review uses the selected canonical UTC start and offered UTC service end in
  the explicit provider timezone. Selected add-on minutes extend the elapsed
  service end once. A different local end date is displayed explicitly.
  Legacy local-only selections remain provider-local and retain server slot
  validation.
- Checkout keeps the original provider-local fields and canonical UTC payload.
  Review, Checkout, confirmation, client history and calendar time ranges show
  the actual offset for a repeated local hour when the canonical instant is
  present. Historical local-only confirmation values are already local wall
  values and require no browser conversion.
- Public confirmation and client history consume the API's canonical UTC fields
  and provider-local labels. A next-day local end includes its date. These
  displays do not alter the stored appointment or the existing price.
- Management retains the selected-provider effective timezone and All Employees
  viewer-local behavior. The historical Vancouver selected-day regression was
  repaired by scoping assertions to named cards and verifying the viewer-local
  date of the Toronto midnight fixture. The provider-calendar implementation
  and existing provider-zone regression are retained.

Phase 1A.5 verified package login recovery preserves the selected canonical
slot and tenant context. The original Vancouver provider and manager calendar
regressions passed under Vancouver TZ. Release remains blocked by the verified
legacy manager package authorization defect; see the backend Checkout and
Package source of truth and the consolidated Phase 1A.5 report.

---
title: Booking Management How-To
description: Manage bookings from the Manager Portal.
---

# Booking Management How-To

## Where to click

Manager Portal → Services & Bookings → Bookings

For the calendar and payment workflow, open:

Manager Portal → Services & Bookings → Booking Checkout

## Advanced Management → Slots and Team Calendar

The manager pilot requires an authenticated manager and the server's
`booking_calendar_pilot` response. Only company 36 is eligible. Both manager
entry points retain the previous production Slots module for other companies
and absent rollout flags. `BOOKING_CALENDAR_PILOT_ENABLED=false` disables the
pilot on the API. The flag grants no booking authority. Remove the classic
module when the pilot ends. Employee calendars and the standalone manager
booking workflow remain independent of this flag.

For a direct booking, compare the artist, availability, service, date,
timezone and UTC interval against the selected slot and the server preview.
The final review shows the artist and time in both relevant zones. Only
**Confirm booking** submits the reviewed selection. A mismatched appointment
response, changed touch target or inconsistent preview requires reselection.

The Phase 5.5 release candidate uses `AllEmployeeSlotsCalendar` for manager
slots and `MySetmoreCalendar` for employees. Both use `BookingCalendar` for
Day, Week and Month. Managers also have Team, with artist columns on desktop
and a searchable agenda on mobile. Calendar preferences are account and
tenant specific. Team density changes the scale without changing event times.

Each event carries the provider, availability and appointment identifiers from
the server. Merged appointments require an explicit choice unless the authorized
booking catalogue supplies individual intervals. Short appointments preserve
their actual positions. Hover, keyboard focus and selection provide details.
The latest selection owns the dialog. A late appointment response is discarded
after a different selection, filter change, calendar navigation or unmount.

For a free interval, **Book appointment** opens `ClientBookingView` with the
provider and local date. It checks the availability ID, provider zone and exact
UTC instant against the offered slot, then verifies the booking preview. The
manager can change time using the same picker. Payment review requires effective
checkout access and a resolved balance. Refund and cancellation remain separate.

Employee availability actions follow effective workspace and personal grants.
Create adds intervals. Edit can shorten or delete an eligible free slot. Close
controls day and range closure. Block time requires Edit and Close, previews
remaining intervals and revalidates before saving. Protected, booked, shift-linked
and group-capacity intervals retain server protection. Individual team actions use
the event owner. Bulk actions require an explicit artist.

### Booking delivery and privacy

The backend [transactional email contract](https://github.com/uc4u2/scheduling-application/blob/7b8572d4fe6e4fac390285da1ecec733270bd126/docs/TRANSACTIONAL_EMAIL_SOURCE_OF_TRUTH.md)
governs both previews and delivery. Existing recipients retain their defaults.
Artist and manager event choices are personal and remain subject to assignment,
manager sharing and Artist Visibility. Restricted staff prices are withheld in
HTML, plain text and preview data. Delivery rechecks current access. Supplemental
updates and AI approval notices require opt-in. Review links require authentication
and explicit approval. Customer reminders remain independently controlled.

The [Google Calendar contract](https://github.com/uc4u2/scheduling-application/blob/7b8572d4fe6e4fac390285da1ecec733270bd126/docs/GOOGLE_CALENDAR_SOURCE_OF_TRUTH.md)
uses mapped events and current assignment. Reassignment removes the old managed
event and synchronizes the eligible new artist. Recovery uses the existing export
log. External artist events exclude sensitive customer details and management links.

## Booking Checkout calendar

- The calendar opens with today selected.
- Select a date to show that day's bookings below the calendar.
- Completed and cancelled bookings remain visible with their actual booking and payment statuses.
- On desktop, select a calendar event or a daily booking card to open the same Collect Payment dialog. On mobile, selecting a date, event, or overflow link moves to that day's booking cards; select a card to open payment details.
- Department, employee, and calendar-view controls are under **Filters & calendar options**, which is collapsed by default. The active filter summary remains visible on larger screens and is hidden on narrow screens to prevent clipping.
- When one employee is selected, calendar rendering, Today, the selected-day list, and availability mutations use that employee's effective availability timezone. The All Employees view retains the viewer's display timezone and keeps mutations disabled. Backend-localized ISO timestamps remain the source data; the UI does not truncate UTC timestamps or infer payment state from booking state.

## Selected-day availability

Managers and team members with **Manage shifts** permission can manage the selected day's free availability from Booking Checkout after selecting one employee.

- **Edit Available Window** keeps existing free slots whose employee-local start falls inside the chosen range. It does not create, extend, or reopen availability.
- **Close Day** removes free availability for that employee-local day. Existing bookings are preserved; attendance, payroll, refunds, and shifts are unchanged.
- The result reports both removed free slots and booked slots that were preserved, including zero-result actions.
- **Refresh availability** reloads the selected employee's current free/booked fragments.
- Each free slot has an individual **Edit slot** and **Delete slot** menu. These actions use the same protected, audited availability contract as Advanced Management; booked slots cannot be deleted through availability controls.
- **Open detailed slot management** opens the existing Advanced Management Slots panel on the same employee and date. On mobile, that deep link moves directly to the selected-day slot list.

These actions use the canonical bulk availability endpoints and require manager or Manage shifts permission. Payment-only permission does not grant availability access, and All Employees cannot be used as a mutation target.

When a signed-in non-primary manager also has an active employee record, Booking Checkout selects that employee by default and opens on today in the employee's effective timezone. Primary managers retain the team-wide All Employees calendar by default so another employee's booking is not hidden after authentication finishes. Managers can still choose All Employees or another employee. Appointment/client deep links retain their requested scope instead of being replaced by the default.

## Manage a booked appointment

Managers can open a booking card and use **Manage booking** to change its date/time or cancel it. Rescheduling and cancellation use the established booking endpoints and queue the existing client notification. Payment status is not inferred or changed by these actions. Cancelling a paid appointment does not issue a refund; refunds remain a separate Payments & Refunds action.

## Step 1: Find a booking

1. Use the date range and status filters.
2. Click a booking row to open details.

## Step 2: Edit or reassign

1. Change the date/time if needed.
2. Reassign to another staff member.
3. Add a manager note.
4. Save changes.

## Step 3: Cancel or mark no-show

1. Open the booking.
2. Click **Cancel** or **Mark No Show**.
3. Confirm the action and notifications.

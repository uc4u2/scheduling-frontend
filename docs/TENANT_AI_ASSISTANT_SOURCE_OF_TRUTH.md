# External AI Assistant manager experience

The manager dashboard AI Assistant entry and Settings > Integration Activity >
AI assistants render the same `SettingsAiAssistants` component. The backend
status response determines eligibility, connector URL, and visible connection
records; the browser is not an authorization boundary. Eligible managers can
copy the link immediately and choose permissions during actual authorization.
Sensitive actions continue to require their existing in-app approvals.

The `subscription_required` response displays the Starter upgrade link to the
existing billing settings. Existing connections remain visible and may be
disconnected when `can_manage_connections` is true; they cannot be used while
eligibility is lost. Other ineligibility reasons are not presented as an
upgrade. A missing issuer or disabled feature remains unavailable.

External AI Assistant is separate from AI Commerce Copilot. It is included
with eligible Starter and higher subscriptions and has no separate commercial
action allowance. Commerce Copilot retains its own billing and usage rules.
Provider setup is initiated in the compatible external assistant; no direct
one-click provider installation is represented as available here.

Deploy the subscription-enforcing backend first. No migration or new billing
product is required. Frontend rollback restores the older connection UI; a
backend rollback additionally removes subscription enforcement.


## Employee connection

The employee dashboard More menu and mobile workspace menu show Employee AI
Assistant only when the employee permission response reports employee_ai_enabled.
The employee and recruiter route aliases render the same employee-only view.
It checks the current status, offers one connection link, and allows
disconnection of an owned grant. Advanced settings shows the sole
employee.schedule.read scope for troubleshooting. The shared consent page
presents access in plain language. The manager view includes subscription
status, individual connection controls, and expandable activity history.
The same consent screen requires affirmative consent for each transaction.
The browser does not issue tokens or use manager actions for employees.
An expired subscription pauses access and keeps disconnection available on
the connection page. The server remains the authority for tenant eligibility,
ownership and revocation. The restricted individual pilot uses server-side
configuration and an explicit employee grant. Keep the global employee
rollout off pending real-provider verification.

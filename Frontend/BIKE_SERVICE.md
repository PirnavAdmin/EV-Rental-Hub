# Emergency bike service

Deploy the API and frontend together. The existing bike service initializer creates
`RepairShifts` and `RepairCodes` in MySQL. Give the initializer permission to create
the tables. No seed technicians are required. Repair events and quotes use the
existing service ticket payload. Image galleries use the existing service evidence
store, and emergency support tickets appear in Admin → Requests.

## Technician access

1. In Admin → Service Management, select Add technician or Edit technician.
2. Verify the person's identity and enter their existing customer account ID
   and matching registered mobile. This explicitly grants technician permissions.
   Delivery accounts do not receive access. Clear the link to remove access
   after finishing or reassigning any accepted job.
3. Enter service PINs and areas, set availability, and optionally specify daily
   working hours in Indian Standard Time. Both fields blank means no hours filter.
4. The linked account signs in normally and opens Bike Service → Technician
   workspace. It can only work on assigned requests.

## Operations

- After acceptance the technician can share a position and arrival estimate
  manually or opt in to GPS updates. Keep the workspace visible. Updates depend
  on browser permissions, HTTPS or localhost, and device position changes.
  Active requests refresh every 30 seconds outside dialogs. Positions older
  than five minutes are treated as stale. Distances are straight-line estimates.
- Record the inspection and upload before photos prior to starting repairs.
  Send the complete parts list and wait for customer approval. Resubmitting
  a quote replaces the previous list and requires approval again.
- Upload after photos before requesting completion. The customer should inspect
  the repair before sharing the code. The assigned technician verifies the OTP.
  Admin can operate on behalf of technicians without linked accounts.
- Admin records verified external payments and technician earnings separately.
  Recording an amount does not initiate a payment or transfer.

## Configuration

Set these API environment variables using deployment secrets where appropriate.

| Variable | Purpose |
| --- | --- |
| `ServiceSmtp__Host` | SMTP server supporting STARTTLS |
| `ServiceSmtp__Port` | SMTP port, default 587 |
| `ServiceSmtp__From` | Authorized sender address |
| `ServiceSmtp__User`, `ServiceSmtp__Password` | Credentials if required by the relay |
| `ServiceSupport__WhatsApp` | Registered WhatsApp number including country code |

Set the support phone in Admin settings. Keep ASP.NET Data Protection keys
persistent and shared between API replicas. Use Production outside local testing.
Production requires a registered customer email and working SMTP. OTPs expire in
10 minutes, allow five attempts, and have a one-minute resend cooldown. After
five failures a new code can be requested after ten minutes from issuance.
Only an ASP.NET Development server with the Vite development client displays
the customer-only development code in the interface.

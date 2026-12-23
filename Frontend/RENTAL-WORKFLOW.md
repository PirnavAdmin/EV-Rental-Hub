# Rent now

Rent now opens #/agreement/{bikeId} before creating any application. The customer must check the declaration and choose Agree and continue. Guests sign in next. The selected bike, dates and plan travel through navigation state to #/customer/book/{bikeId}. Direct booking links without acceptance return to the agreement. Existing applications can still be opened from #/customer/kyc. Authorized staff review submissions through #/admin/kyc.

POST /api/customer/applications/bike/{bike} expects `{"version":"1.0","accepted":true}`. The updated API stores the version, customer, bike and server receipt time with the encrypted draft. The later policy declarations still apply when the price and rental period are known. The preliminary checkbox alone does not confirm a booking. Deploy the API changes for persistent recording.

## Deployment status

The configured remote API returned 404 for /api/customer/applications. If the applications API is unavailable, the frontend retrieves the real bike and profile. Customers can prepare details in memory and check daily estimates for matching pickup and return times. Leaving the page discards unsaved changes. The legacy estimate receives only rental parameters. Verification, uploads, draft persistence, submission and payment stay unavailable. After a successful reconnection an existing progressed server draft takes precedence. Deploy the changes in Backend/EVRentalHub.Api and point VITE_API_BASE_URL to that deployment. No hosted data was modified. Legacy hosted endpoints remain unchanged until then.

The local API rejects direct paid booking creation, customer payment status changes, manual admin settlement and manual refunds for gateway bookings. Payment history is scoped through owned bookings. Unlinked payments such as standalone memberships may be omitted. The old customer payment dialog now points to applications. Demo seeding is disabled unless Development and SeedDemoData are both enabled.

## Configuration

Keep private configuration on the server. Use a secret manager for keys.

- ConnectionStrings__MySql and Jwt__Key are required. The default JWT placeholder is rejected. Use at least 32 random bytes and rotate existing exposed development credentials.
- Rental__Reviewers contains comma-separated authorized admin IDs. An admin bearer token is also required.
- Rental__Vehicles__BIKEID__MinimumAge and Rental__Vehicles__BIKEID__Licence specify the approved minimum age and a boolean licence requirement per actual bike ID. Missing rules block progression.
- Rental__IdentityTypes accepts a comma-separated subset of Passport, Voter ID and Masked Aadhaar. The last option also requires Rental__MaskValidator, a trusted local executable that accepts raw bytes on stdin and returns exit code zero with exactly MASKED on stdout only for a validated masked document. No mask validator is bundled.
- Rental__selfie and Rental__addressProof are optional booleans. Profile photo is mandatory.
- Rental__PrivateDirectory must be a private absolute path outside the application and web roots. Grant access only to the API account. Rental__ClamScan must point to an installed local clamscan executable with updated signatures. Uploads fail closed on scan failures. Persist the ASP.NET Data Protection key ring with encryption at rest and restricted permissions.
- Rental__PolicyVersion, Rental__TermsUrl, Rental__DamageUrl and Rental__PrivacyUrl must reference approved policies over HTTPS. Rental__Reuse enables same-bike reuse subject to validity and identity checks.
- Rental__KeyId, Rental__KeySecret and Rental__WebhookSecret are reserved for payment integration. Setting them alone does not enable checkout.

## API and storage

Data/RentalSchema.cs runs additive MySQL DDL during API startup. RentalCases stores an encrypted application payload, document references, review history, dates, status and gateway references. ContactProofs holds protected challenges. Files use encrypted local storage. Defaults include 5 MB per upload, five-minute codes, five attempts, 60 seconds between sends, 30-day contact verification and 30-day draft expiry. Confirm retention and privacy policies before release.

Under /api/customer/applications use POST bike/{bike}, GET collection, GET/PUT/DELETE {id}, POST contact/{phone|email}/{send|verify}, POST/GET/DELETE {id}/documents/{kind}, POST {id}/estimate, POST {id}/submit, POST {id}/order, POST {id}/verify and GET {id}/receipt. GET {id} also evaluates payment eligibility. Admin review uses /api/admin/kyc/applications, /{id}, /{id}/documents/{kind} and /{id}/review. The callback route is /api/payments/webhook. Request DTOs and guards are in Services/RentalWorkflow.cs. The customer service uses existing bike rates, GST and coupon logic. Plans round up to full billing units, with 7-day weeks and 30-day months. Times use IST.

## Release blockers and tests

IRentalProviders currently has only a disabled implementation. OTP delivery, confirmations and gateway operations cannot run. The payment button remains disabled. Approved messaging and payment adapters, checkout UI, refund and uncertain-order recovery, access auditing, validated file inspection and privacy review are required before real use. No external payments were attempted.

Run node --test tests/rental.test.mjs, npx tsc --noEmit and npm run build in Frontend. Run dotnet build in Backend/EVRentalHub.Api. Local checks passed for these builds, eight frontend validation and navigation cases, 19 anonymous access checks, isolated MySQL 8.0.46 startup and restart, and additive schema creation against empty existing tables. Authenticated end-to-end, real uploads, concurrent booking, approval, checkout, receipt, notifications and browser layout checks remain unverified.

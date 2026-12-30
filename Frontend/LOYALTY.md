# Rider rewards

Deploy the API and web app together. The database initializer creates
`LoyaltyAccounts` and `LoyaltyEntries`. Existing membership plans and active
offers are read from MySQL. No seed records or new packages are required.

## Operating rules

- Customers share their code from Rewards. A friend applies it once before
  their first booking. Each side earns 250 points after the friend's first
  completed, paid, positive-value ride. Every qualifying ride also earns
  its rider 120 points. The balance is recalculated from qualifying bookings,
  so refunds can reverse points.
- A free battery swap reserves 250 points. Confirm the request ID and
  availability at the hub. Record the hub reference after the swap.
  Declining releases the points. This does not reserve physical inventory.
- Membership changes are requests. Verify the fee through the business's
  payment records before approval. Renewals extend a known unexpired term.
  Changing tiers replaces the term upon approval without automatic proration.
  Legacy assignments without a recorded term have no inferred expiry.
- Customer Overview and Membership show in-app reminders in the last seven
  days. Membership eligibility uses the new term record. Older profile views
  may still show the assigned plan name after a term ends.
- Offers lists eligible post-rental credits for paid, completed bookings.
  Credits use the booking amount less driver charges, excluding the separate
  deposit. A customer chooses one credit per booking. Staff should verify
  promotional terms, prior discounts and the external credit before marking
  it fulfilled. Checkout totals and payment processing are unchanged.

## Administration

Use Admin → Rewards desk for these requests. Verify the rider and request ID,
then record a unique external reference for each paid activation, issued
credit or completed swap. The desk records activity and does not transfer funds.
Avoid using the separate direct membership assignment action for these requests
because it does not manage term dates.

export const MEMBERSHIP_PLANS = {
  Basic: {
    name: "Basic",
    price: 0,
    discount: 0,
    depositDiscount: 0,
    freeMinutes: 0,
    prioritySupport: false,
    priorityBooking: false,
  },
  Plus: {
    name: "Plus",
    price: 299,
    discount: 10,
    depositDiscount: 10,
    freeMinutes: 30,
    prioritySupport: true,
    priorityBooking: true,
  },
  Unlimited: {
    name: "Unlimited",
    price: 799,
    discount: 15,
    depositDiscount: 20,
    freeMinutes: 60,
    prioritySupport: true,
    priorityBooking: true,
  },
};

export const getMembership = (memberships, customerId) => {
  const membership = memberships?.[customerId];
  return membership && MEMBERSHIP_PLANS[membership.plan]
    ? membership
    : { plan: "Basic" };
};

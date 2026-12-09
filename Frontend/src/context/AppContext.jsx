import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import useLocalStorage from "../hooks/useLocalStorage";
import { initialBikes } from "../data/bikes";
import { getHubName, hubs as hubSeed } from "../data/hubs";
import { MEMBERSHIP_PLANS } from "../data/membership";
import {
  customers as custSeed,
  deliveryPersons as deliveryPersonSeed,
  initialPayments,
  initialTasks,
} from "../data/people";
import {
  initialComplaints,
  initialCustomerFeedback,
  initialCustomerRequests,
  initialInspections,
  initialRepairs,
  initialSpareParts,
} from "../data/operations";
import {
  hashCustomerPassword,
  verifyCustomerPassword,
} from "../utils/customerAuth";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  // DEMO AUTH ONLY: not secure. Stored in LocalStorage.
  const [user, setUser] = useLocalStorage("evhub_user", null);
  const [theme, setTheme] = useLocalStorage("evhub_theme", "light");
  const [bikes, setBikes] = useLocalStorage("evhub_bikes", initialBikes);
  const [hubs, setHubs] = useLocalStorage("evhub_hubs", hubSeed);
  const [customers, setCustomers] = useLocalStorage(
    "evhub_customers",
    custSeed,
  );
  const [customerCredentials, setCustomerCredentials] = useLocalStorage(
    "evhub_customer_credentials",
    {},
  );
  const [payments, setPayments] = useLocalStorage(
    "evhub_payments",
    initialPayments,
  );
  const [tasks, setTasks] = useLocalStorage("evhub_tasks", initialTasks);
  const [deliveryPeople, setDeliveryPeople] = useLocalStorage(
    "evhub_delivery_people",
    deliveryPersonSeed,
  );
  const [inspections, setInspections] = useLocalStorage(
    "evhub_inspections",
    initialInspections,
  );
  const [repairs, setRepairs] = useLocalStorage(
    "evhub_repairs",
    initialRepairs,
  );
  const [spareParts, setSpareParts] = useLocalStorage(
    "evhub_spare_parts",
    initialSpareParts,
  );
  const [complaints, setComplaints] = useLocalStorage(
    "evhub_complaints",
    initialComplaints,
  );
  const [customerRequests, setCustomerRequests] = useLocalStorage(
    "evhub_customer_requests",
    initialCustomerRequests,
  );
  const [customerFeedback, setCustomerFeedback] = useLocalStorage(
    "evhub_customer_feedback",
    initialCustomerFeedback,
  );
  const [customerNotifications, setCustomerNotifications] = useLocalStorage(
    "evhub_customer_notifications",
    [],
  );
  const [customerMessages, setCustomerMessages] = useLocalStorage(
    "evhub_customer_messages",
    [],
  );
  const [workReports, setWorkReports] = useLocalStorage(
    "evhub_work_reports",
    [],
  );
  const [attendance, setAttendance] = useLocalStorage(
    "evhub_delivery_attendance",
    [],
  );
  const [trackingHistory, setTrackingHistory] = useLocalStorage(
    "evhub_tracking_history",
    [],
  );
  const [bookings, setBookings] = useLocalStorage("evhub_bookings", []);
  const [swapReservations, setSwapReservations] = useLocalStorage(
    "evhub_swap_reservations",
    [],
  );
  const [memberships, setMemberships] = useLocalStorage(
    "evhub_memberships",
    {},
  );
  const [sosAlerts, setSosAlerts] = useLocalStorage("evhub_sos_alerts", []);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const seededPayments = new Map(
      initialPayments.map((payment) => [payment.id, payment]),
    );
    let changed = false;
    const migratedPayments = payments.map((payment) => {
      const seed = seededPayments.get(payment.id);
      if (!seed || !seed.history) return payment;
      if (
        payment.history === seed.history &&
        payment.dues === seed.dues &&
        payment.paymentMethod === seed.paymentMethod &&
        payment.rentalWeeks === seed.rentalWeeks
      )
        return payment;
      changed = true;
      return {
        ...payment,
        history: seed.history,
        dues: seed.dues,
        paymentMethod: seed.paymentMethod,
        accountName: seed.accountName,
        rentalWeeks: seed.rentalWeeks,
      };
    });
    initialPayments.forEach((payment) => {
      if (!migratedPayments.some((current) => current.id === payment.id)) {
        migratedPayments.push(payment);
        changed = true;
      }
    });
    if (changed) {
      setPayments(migratedPayments);
    }
  }, [payments, setPayments]);
  useEffect(() => {
    const defaultBikes = new Map(initialBikes.map((bike) => [bike.id, bike]));
    let addedSeedBikes = false;
    const migratedBikes = bikes.map((bike) => {
      const oldGeneratedImage =
        /(?:^|\/)(?:amo-electric|astrid-electric|bgauss-electric|ryder-electric|vehicle-[^/]+)(?:-[^/.]+)?\.svg(?:$|[?#])/i.test(
          bike.image || "",
        ) ||
        /(?:^|\/)(?:ola-s1-pro|hero-optima-plus|bajaj-chetak)(?:-[^/]+)?\.jpg(?:$|[?#])/i.test(
          bike.image || "",
        );
      const defaultBike = defaultBikes.get(bike.id);
      if (!defaultBike) return bike;
      const needsImageUpdate =
        bike.image?.startsWith("https://halamobility.in/") || oldGeneratedImage;
      const missingTelemetry =
        bike.latitude == null ||
        bike.longitude == null ||
        bike.batterySwaps == null ||
        bike.avgKmPerDay == null;
      if (!needsImageUpdate && !missingTelemetry) return bike;
      return {
        ...defaultBike,
        ...bike,
        ...(needsImageUpdate
          ? { image: defaultBike.image, imageLabel: defaultBike.imageLabel }
          : {}),
        ...(bike.latitude == null ? { latitude: defaultBike.latitude } : {}),
        ...(bike.longitude == null ? { longitude: defaultBike.longitude } : {}),
        ...(bike.batterySwaps == null
          ? { batterySwaps: defaultBike.batterySwaps }
          : {}),
        ...(bike.avgKmPerDay == null
          ? { avgKmPerDay: defaultBike.avgKmPerDay }
          : {}),
        ...(bike.renterCid == null && defaultBike.renterCid
          ? { renterCid: defaultBike.renterCid }
          : {}),
      };
    });
    initialBikes.slice(10).forEach((seedBike) => {
      if (!migratedBikes.some((bike) => bike.id === seedBike.id)) {
        migratedBikes.push(seedBike);
        addedSeedBikes = true;
      }
    });
    if (
      addedSeedBikes ||
      migratedBikes.some((bike, index) => bike !== bikes[index])
    )
      setBikes(migratedBikes);
  }, [bikes, setBikes]);
  useEffect(() => {
    const defaultHubs = new Map(hubSeed.map((hub) => [hub.id, hub]));
    let updated = false;
    const migratedHubs = hubs.map((hub) => {
      const seededHub = defaultHubs.get(hub.id);
      if (!seededHub) return hub;
      const oldName = `${hub.area} Swap Hub (Demo)`;
      const needsNameUpdate = hub.name === oldName;
      const needsImageUpdate = hub.image?.startsWith("https://picsum.photos/");
      if (!needsNameUpdate && !needsImageUpdate) return hub;
      updated = true;
      return {
        ...hub,
        ...(needsNameUpdate ? { name: getHubName(hub.area) } : {}),
        ...(needsImageUpdate ? { image: seededHub.image } : {}),
      };
    });
    if (updated) setHubs(migratedHubs);
  }, [hubs, setHubs]);
  useEffect(() => {
    const seededPeople = new Map(
      deliveryPersonSeed.map((person) => [person.id, person]),
    );
    const migratedPeople = deliveryPeople.map((person) => {
      const seed = seededPeople.get(person.id);
      return seed ? { ...seed, ...person } : person;
    });
    if (JSON.stringify(migratedPeople) !== JSON.stringify(deliveryPeople)) {
      setDeliveryPeople(migratedPeople);
    }
  }, [deliveryPeople, setDeliveryPeople]);
  useEffect(() => {
    const seededCustomers = new Map(
      custSeed.map((customer) => [customer.id, customer]),
    );
    const migratedCustomers = customers.map((customer) => {
      const seed = seededCustomers.get(customer.id);
      return seed ? { ...seed, ...customer } : customer;
    });
    if (JSON.stringify(migratedCustomers) !== JSON.stringify(customers)) {
      setCustomers(migratedCustomers);
    }
  }, [customers, setCustomers]);
  useEffect(() => {
    const migratedTasks = tasks.map((task, index) =>
      task.deliveryPersonId
        ? task
        : { ...task, deliveryPersonId: index === 1 ? "DP-002" : "DP-001" },
    );
    if (migratedTasks.some((task, index) => task !== tasks[index])) {
      setTasks(migratedTasks);
    }
  }, [tasks, setTasks]);

  const toast = useCallback((msg) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);
  const subscribeToPlan = (plan) => {
    if (!user?.cid || !MEMBERSHIP_PLANS[plan]) {
      toast("Choose a valid membership plan");
      return;
    }
    setMemberships((current) => ({
      ...current,
      [user.cid]: { plan, startedAt: new Date().toISOString() },
    }));
    toast(`${plan} membership selected · demo only`);
  };
  const triggerSos = ({ bikeId, reg, location }) => {
    if (!user?.cid) {
      toast("Sign in to record an SOS alert");
      return;
    }
    setSosAlerts((current) => [
      {
        id: `SOS-${Date.now()}`,
        customerCid: user.cid,
        customerName: user.name,
        bikeId: bikeId || "",
        reg: reg || "",
        location: location || "",
        createdAt: new Date().toISOString(),
        status: "Open",
      },
      ...current,
    ]);
    toast("Demo SOS alert recorded. Contact local emergency services if needed.");
  };

  const login = (role, name, dpId = "DP-001", customerId = "CUS-001") =>
    setUser({
      role,
      name,
      cid: role === "customer" ? customerId : null,
      dpId: role === "delivery" ? dpId : null,
    });
  const authenticateCustomer = async (customer, password) => {
    const credential = customerCredentials[customer.id];
    if (!credential) return password.length >= 4;
    return verifyCustomerPassword(password, credential);
  };
  const registerCustomer = async (data) => {
    const email = data.email.trim().toLowerCase();
    if (customers.some((customer) => customer.email?.toLowerCase() === email)) {
      return {
        ok: false,
        message: "An account with that email already exists",
      };
    }
    const credential = await hashCustomerPassword(data.password);
    const next =
      Math.max(
        0,
        ...customers.map(
          (customer) => Number(customer.id.replace("CUS-", "")) || 0,
        ),
      ) + 1;
    const id = `CUS-${String(next).padStart(3, "0")}`;
    const customer = {
      id,
      name: data.name.trim(),
      email,
      mobile: data.mobile.trim(),
      address: data.address.trim(),
      emergencyName: data.emergencyName?.trim() || "",
      emergencyMobile: data.emergencyMobile?.trim() || "",
      photo: "",
      accountStatus: "Active",
      kyc: "Pending",
      aadhaar: "Not uploaded",
      licence: "Not uploaded",
      pan: "Not uploaded",
    };
    setCustomers([...customers, customer]);
    setCustomerCredentials({ ...customerCredentials, [id]: credential });
    setUser({ role: "customer", name: customer.name, cid: id, dpId: null });
    return { ok: true, customer };
  };
  const changeCustomerPassword = async (
    customerId,
    currentPassword,
    newPassword,
  ) => {
    const credential = customerCredentials[customerId];
    if (
      credential &&
      !(await verifyCustomerPassword(currentPassword, credential))
    ) {
      return { ok: false, message: "Current password is incorrect" };
    }
    if (!credential && currentPassword.length < 4) {
      return { ok: false, message: "Enter the current demo password" };
    }
    const updatedCredential = await hashCustomerPassword(newPassword);
    setCustomerCredentials({
      ...customerCredentials,
      [customerId]: updatedCredential,
    });
    setCustomers(
      customers.map((customer) =>
        customer.id === customerId
          ? { ...customer, passwordUpdatedAt: new Date().toISOString() }
          : customer,
      ),
    );
    return { ok: true };
  };
  const resetCustomerPassword = async (customerId, newPassword) => {
    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer)
      return { ok: false, message: "Customer account was not found" };
    if (newPassword.length < 8) {
      return {
        ok: false,
        message: "Use at least 8 characters for the new password",
      };
    }
    const updatedCredential = await hashCustomerPassword(newPassword);
    setCustomerCredentials({
      ...customerCredentials,
      [customerId]: updatedCredential,
    });
    setCustomers(
      customers.map((entry) =>
        entry.id === customerId
          ? { ...entry, passwordUpdatedAt: new Date().toISOString() }
          : entry,
      ),
    );
    return { ok: true };
  };
  const updateProfile = (updates) => {
    setUser((current) => (current ? { ...current, ...updates } : current));
    if (user?.role === "customer" && user.cid) {
      setCustomers((current) =>
        current.map((customer) =>
          customer.id === user.cid ? { ...customer, ...updates } : customer,
        ),
      );
    }
  };
  const logout = () => setUser(null);
  const resetDemo = () => {
    localStorage.clear();
    location.href = "/";
  };

  const value = {
    user,
    login,
    authenticateCustomer,
    registerCustomer,
    changeCustomerPassword,
    resetCustomerPassword,
    logout,
    updateProfile,
    theme,
    toggleTheme: () => setTheme(theme === "light" ? "dark" : "light"),
    bikes,
    setBikes,
    hubs,
    setHubs,
    customers,
    setCustomers,
    payments,
    setPayments,
    tasks,
    setTasks,
    deliveryPeople,
    setDeliveryPeople,
    inspections,
    setInspections,
    repairs,
    setRepairs,
    spareParts,
    setSpareParts,
    complaints,
    setComplaints,
    customerRequests,
    setCustomerRequests,
    customerFeedback,
    setCustomerFeedback,
    customerNotifications,
    setCustomerNotifications,
    customerMessages,
    setCustomerMessages,
    workReports,
    setWorkReports,
    attendance,
    setAttendance,
    trackingHistory,
    setTrackingHistory,
    bookings,
    setBookings,
    swapReservations,
    setSwapReservations,
    memberships,
    subscribeToPlan,
    sosAlerts,
    triggerSos,
    toast,
    resetDemo,
  };
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

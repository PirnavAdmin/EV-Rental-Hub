export type Role = "customer" | "delivery" | "admin";

export interface Session {
  role: Role;
  userId: string;
  name: string;
  phone: string;
  email?: string;
}

export type BikeStatus = "Available" | "Rented" | "Reserved" | "Maintenance";

export interface Bike {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: "Standard" | "Premium" | "Cargo" | "Commuter";
  regNo: string;
  battery: number;
  range: number;
  health: number;
  hourly: number;
  daily: number;
  weekly: number;
  monthly: number;
  deposit: number;
  area: string;
  hubId: string;
  status: BikeStatus;
  odo: number;
  chargingTime: string;
  topSpeed: number;
  load: string;
  rating: number;
  reviews: number;
  image: string;
  color: string;
  year: number;
  features: string[];
  lat: number;
  lng: number;
}

export interface Hub {
  id: string;
  name: string;
  address: string;
  area: string;
  lat: number;
  lng: number;
  chargingPoints: number;
  totalPoints: number;
  batteryStock: number;
  swapAvailable: number;
  hours: string;
  contact: string;
  manager: string;
  status: "Open" | "Busy" | "Closed";
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  area: string;
  joined: string;
  kycStatus: "Verified" | "Pending" | "Rejected";
  membership: "None" | "Ride+" | "Commute Pro" | "Delivery Max";
  trips: number;
  spend: number;
  status: "Active" | "Blocked";
  bikeId?: string;
  documents: { type: string; name: string; status: string }[];
}

export interface Rider {
  id: string;
  name: string;
  phone: string;
  zone: string;
  rating: number;
  status: "Online" | "On task" | "Offline";
  tasksDone: number;
  earningsToday: number;
  deliveriesToday: number;
  vehicle: string;
  joined: string;
}

export interface Booking {
  id: string;
  customerId: string;
  customerName: string;
  bikeId: string;
  bikeName: string;
  bikeImage: string;
  start: string;
  end: string;
  plan: "Hourly" | "Daily" | "Weekly" | "Monthly";
  amount: number;
  deposit: number;
  status: "Active" | "Upcoming" | "Completed" | "Cancelled";
  paymentStatus: "Paid" | "Pending" | "Refunded";
  fulfilment: "Hub pickup" | "Doorstep delivery";
  address: string;
  hubId: string;
  otp: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  customer: string;
  bookingId: string;
  amount: number;
  method: "UPI" | "Card" | "Net banking" | "Wallet";
  status: "Paid" | "Pending" | "Refunded" | "Failed";
  date: string;
  type: "Rental" | "Deposit" | "Membership" | "Late fee" | "Refund";
}

export interface Task {
  id: string;
  type: "Pickup" | "Delivery" | "Return" | "Swap";
  customer: string;
  phone: string;
  address: string;
  bikeName: string;
  riderId: string;
  status: "Pending" | "Accepted" | "In progress" | "Completed";
  time: string;
  amount: number;
  otp: string;
  notes?: string;
}

export interface Repair {
  id: string;
  bikeId: string;
  bikeName: string;
  issue: string;
  severity: "Low" | "Medium" | "High";
  assigned: string;
  status: "Reported" | "In repair" | "Quality check" | "Resolved";
  cost: number;
  date: string;
}

export interface Complaint {
  id: string;
  customer: string;
  subject: string;
  category: string;
  priority: "Low" | "Medium" | "High";
  status: "Open" | "In review" | "Resolved";
  date: string;
  description: string;
  bikeName?: string;
}

export interface Inspection {
  id: string;
  bikeId: string;
  bikeName: string;
  inspector: string;
  date: string;
  score: number;
  notes: string;
  status: "Passed" | "Needs attention" | "Failed";
}

export interface Part {
  id: string;
  name: string;
  category: string;
  sku: string;
  stock: number;
  reorder: number;
  price: number;
  supplier: string;
}

export interface SupportRequest {
  id: string;
  customer: string;
  type: string;
  detail: string;
  status: "Pending" | "Approved" | "Declined";
  date: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  type: "Rental" | "Payment" | "System" | "Offer";
  time: string;
  read: boolean;
  audience: "all" | "customer" | "delivery" | "admin";
}

export interface Attendance {
  id: string;
  rider: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: "Present" | "Late" | "Leave";
  hours: number;
}

export interface WorkReport {
  id: string;
  rider: string;
  date: string;
  deliveries: number;
  pickups: number;
  distance: number;
  earnings: number;
  rating: number;
}

export interface Offer {
  id: string;
  title: string;
  code: string;
  detail: string;
  discount: string;
  active: boolean;
  color: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  price: number;
  period: string;
  discount: string;
  perks: string[];
  popular?: boolean;
}

export interface AdminUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: string;
  password: string;
}

export interface Settings {
  company: string;
  city: string;
  supportPhone: string;
  supportEmail: string;
  deliveryFee: number;
  securityDeposit: number;
  lateFee: number;
  autoApproveKyc: boolean;
  maintenanceMode: boolean;
}

export interface DB {
  version: number;
  bikes: Bike[];
  hubs: Hub[];
  customers: Customer[];
  riders: Rider[];
  bookings: Booking[];
  payments: Payment[];
  tasks: Task[];
  repairs: Repair[];
  complaints: Complaint[];
  inspections: Inspection[];
  parts: Part[];
  requests: SupportRequest[];
  notifications: Notice[];
  attendance: Attendance[];
  reports: WorkReport[];
  offers: Offer[];
  membershipPlans: MembershipPlan[];
  admins: AdminUser[];
  settings: Settings;
}

const iso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

const B = (
  id: string,
  name: string,
  brand: string,
  model: string,
  category: Bike["category"],
  regNo: string,
  battery: number,
  range: number,
  daily: number,
  area: string,
  hubId: string,
  status: BikeStatus,
  image: string,
  color: string,
  lat: number,
  lng: number,
  extras: Partial<Bike> = {},
): Bike => ({
  id,
  name,
  brand,
  model,
  category,
  regNo,
  battery,
  range,
  health: 88 + ((Number(id.slice(-1)) * 3) % 10),
  hourly: Math.round(daily / 5),
  daily,
  weekly: daily * 6,
  monthly: daily * 22,
  deposit: 1500,
  area,
  hubId,
  status,
  odo: 4200 + Number(id.slice(-1)) * 371,
  chargingTime: "3.5 hrs",
  topSpeed: 55 + Number(id.slice(-1)) * 2,
  load: category === "Cargo" ? "80 kg cargo" : "150 kg",
  rating: 4.5 + (Number(id.slice(-1)) % 5) / 10,
  reviews: 42 + Number(id.slice(-1)) * 17,
  image,
  color,
  year: 2025,
  features: ["Removable battery", "Regenerative braking", "Digital cluster", "GPS enabled"],
  lat,
  lng,
  ...extras,
});

export const seedData = (): DB => ({
  version: 3,
  bikes: [
    B("EV-001", "AMO Jaunty", "AMO", "Jaunty X", "Standard", "TG 09 EZ 2145", 94, 90, 399, "Madhapur", "HUB-01", "Available", "/images/bike-amber.jpg", "Butter cream", 17.4483, 78.3915, { rating: 4.9, reviews: 128 }),
    B("EV-002", "Astrid Glide", "Astrid", "Glide 110", "Premium", "TG 09 EV 5182", 86, 110, 449, "Hitech City", "HUB-02", "Rented", "/images/bike-astrid.jpg", "Pearl white", 17.4435, 78.3772, { rating: 4.8, reviews: 96, features: ["Removable battery", "Fast charging", "Cruise control", "GPS enabled"] }),
    B("EV-003", "BGauss D15", "BGauss", "D15 Pro", "Standard", "TG 08 EV 9034", 72, 95, 429, "Gachibowli", "HUB-03", "Available", "/images/bike-astrid.jpg", "Glacier white", 17.4401, 78.3489),
    B("EV-004", "Ryder Pro", "Ryder", "Pro 2.0", "Premium", "TG 07 EV 3378", 91, 120, 499, "Jubilee Hills", "HUB-04", "Available", "/images/bike-ryder.jpg", "Matte black", 17.4325, 78.4072, { rating: 4.9, reviews: 211 }),
    B("EV-005", "Zip Cargo", "EV Hub", "Cargo 80", "Cargo", "TG 09 CG 4410", 78, 100, 549, "Kukatpally", "HUB-05", "Available", "/images/bike-cargo.jpg", "Forest green", 17.4948, 78.3996, { load: "80 kg cargo", rating: 4.7, reviews: 74 }),
    B("EV-006", "Volt Urban", "Volt", "Urban 90", "Commuter", "TG 10 EV 6721", 88, 85, 349, "Secunderabad", "HUB-06", "Available", "/images/bike-amber.jpg", "Sand", 17.4399, 78.4983),
    B("EV-007", "Nimbus Lite", "Nimbus", "Lite 70", "Commuter", "TG 09 EV 2256", 64, 72, 299, "Madhapur", "HUB-01", "Available", "/images/bike-astrid.jpg", "Cloud white", 17.4483, 78.3915, { hourly: 69 }),
    B("EV-008", "Tracker X", "Ryder", "Tracker X", "Premium", "TG 07 EV 8819", 97, 130, 529, "Banjara Hills", "HUB-04", "Rented", "/images/bike-ryder.jpg", "Carbon black", 17.4156, 78.4347),
    B("EV-009", "Sprint One", "Sprint", "One", "Standard", "TG 08 EV 1570", 81, 88, 379, "Hitech City", "HUB-02", "Available", "/images/bike-astrid.jpg", "Steel blue", 17.4435, 78.3772),
    B("EV-010", "Cargo Max", "EV Hub", "Cargo Max", "Cargo", "TG 09 CG 7723", 69, 115, 599, "Kukatpally", "HUB-05", "Reserved", "/images/bike-cargo.jpg", "Hunter green", 17.4948, 78.3996, { load: "120 kg cargo" }),
    B("EV-011", "Metro E1", "Metro", "E1 Commute", "Commuter", "TG 10 EV 4408", 76, 80, 329, "Secunderabad", "HUB-06", "Maintenance", "/images/bike-amber.jpg", "Latte", 17.4399, 78.4983),
    B("EV-012", "Charge GT", "Charge", "GT 450", "Premium", "TG 07 EV 9931", 100, 140, 579, "Financial District", "HUB-03", "Available", "/images/bike-ryder.jpg", "Obsidian", 17.4191, 78.3421, { chargingTime: "2.5 hrs" }),
    B("EV-013", "Hauler 2.0", "EV Hub", "Hauler", "Cargo", "TG 08 CG 6055", 84, 105, 519, "Gachibowli", "HUB-03", "Available", "/images/bike-cargo.jpg", "Olive", 17.4401, 78.3489),
    B("EV-014", "Glide Neo", "Astrid", "Neo", "Standard", "TG 09 EV 3140", 58, 78, 359, "Madhapur", "HUB-01", "Available", "/images/bike-amber.jpg", "Ivory", 17.4483, 78.3915),
    B("EV-015", "Vector S", "Ryder", "Vector S", "Premium", "TG 07 EV 7782", 93, 125, 549, "Jubilee Hills", "HUB-04", "Available", "/images/bike-ryder.jpg", "Gunmetal", 17.4325, 78.4072),
    B("EV-016", "Pace Mini", "Pace", "Mini 60", "Commuter", "TG 09 EV 1204", 90, 65, 279, "Hitech City", "HUB-02", "Available", "/images/bike-astrid.jpg", "Pearl grey", 17.4435, 78.3772),
  ],
  hubs: [
    { id: "HUB-01", name: "Madhapur Mobility Hub", address: "Plot 24, Ayyappa Society, Madhapur, Hyderabad 500081", area: "Madhapur", lat: 17.4483, lng: 78.3915, chargingPoints: 8, totalPoints: 12, batteryStock: 24, swapAvailable: 6, hours: "6:00 AM – 11:00 PM", contact: "+91 40 4850 1101", manager: "Sridhar Rao", status: "Open" },
    { id: "HUB-02", name: "Hitech City Transit Hub", address: "Cyber Towers service lane, Hitech City, Hyderabad 500081", area: "Hitech City", lat: 17.4435, lng: 78.3772, chargingPoints: 10, totalPoints: 14, batteryStock: 31, swapAvailable: 9, hours: "24 hours", contact: "+91 40 4850 1102", manager: "Neha Agarwal", status: "Open" },
    { id: "HUB-03", name: "Gachibowli Energy Point", address: "Near IIIT Junction, Gachibowli, Hyderabad 500032", area: "Gachibowli", lat: 17.4401, lng: 78.3489, chargingPoints: 6, totalPoints: 10, batteryStock: 18, swapAvailable: 4, hours: "6:00 AM – 10:00 PM", contact: "+91 40 4850 1103", manager: "Imran Shaikh", status: "Busy" },
    { id: "HUB-04", name: "Jubilee Hills Charge Studio", address: "Road No. 36, Jubilee Hills, Hyderabad 500033", area: "Jubilee Hills", lat: 17.4325, lng: 78.4072, chargingPoints: 7, totalPoints: 9, batteryStock: 21, swapAvailable: 5, hours: "7:00 AM – 11:30 PM", contact: "+91 40 4850 1104", manager: "Kavya Reddy", status: "Open" },
    { id: "HUB-05", name: "Kukatpally Delivery Depot", address: "KPHB Phase 1, near Forum Mall, Kukatpally, Hyderabad 500072", area: "Kukatpally", lat: 17.4948, lng: 78.3996, chargingPoints: 12, totalPoints: 16, batteryStock: 42, swapAvailable: 14, hours: "5:00 AM – 12:00 AM", contact: "+91 40 4850 1105", manager: "Ganesh Yadav", status: "Open" },
    { id: "HUB-06", name: "Secunderabad Junction Hub", address: "Opp. Clock Tower, Secunderabad, Hyderabad 500003", area: "Secunderabad", lat: 17.4399, lng: 78.4983, chargingPoints: 4, totalPoints: 8, batteryStock: 12, swapAvailable: 2, hours: "6:00 AM – 10:00 PM", contact: "+91 40 4850 1106", manager: "Fatima Khan", status: "Busy" },
    { id: "HUB-07", name: "Financial District Charge Bay", address: "Nanakramguda service road, Financial District, Hyderabad 500032", area: "Financial District", lat: 17.4191, lng: 78.3421, chargingPoints: 9, totalPoints: 12, batteryStock: 27, swapAvailable: 7, hours: "24 hours", contact: "+91 40 4850 1107", manager: "Rakesh Nair", status: "Open" },
  ],
  customers: [
    { id: "C-001", name: "Rohan Mehta", phone: "9849012345", email: "rohan.mehta@example.in", area: "Madhapur", joined: iso(-184), kycStatus: "Verified", membership: "Ride+", trips: 24, spend: 18420, status: "Active", bikeId: "EV-002", documents: [{ type: "Driving licence", name: "DL-TG0920XXXX", status: "Verified" }, { type: "Government ID", name: "Aadhaar-XXXX-4821", status: "Verified" }] },
    { id: "C-002", name: "Sneha Reddy", phone: "9849023456", email: "sneha.reddy@example.in", area: "Gachibowli", joined: iso(-140), kycStatus: "Verified", membership: "Commute Pro", trips: 18, spend: 12980, status: "Active", documents: [{ type: "Driving licence", name: "DL-TG0817XXXX", status: "Verified" }] },
    { id: "C-003", name: "Arjun Kumar", phone: "9849034567", email: "arjun.k@example.in", area: "Kukatpally", joined: iso(-95), kycStatus: "Pending", membership: "Delivery Max", trips: 31, spend: 21540, status: "Active", bikeId: "EV-005", documents: [{ type: "Driving licence", name: "DL-TG0311XXXX", status: "Pending" }] },
    { id: "C-004", name: "Priya Nair", phone: "9849045678", email: "priya.nair@example.in", area: "Hitech City", joined: iso(-72), kycStatus: "Verified", membership: "Ride+", trips: 11, spend: 8280, status: "Active", documents: [{ type: "Driving licence", name: "DL-TG0921XXXX", status: "Verified" }] },
    { id: "C-005", name: "Mohammed Ali", phone: "9849056789", email: "md.ali@example.in", area: "Jubilee Hills", joined: iso(-210), kycStatus: "Verified", membership: "None", trips: 6, spend: 4120, status: "Active", documents: [] },
    { id: "C-006", name: "Divya Sharma", phone: "9849067890", email: "divya.s@example.in", area: "Banjara Hills", joined: iso(-48), kycStatus: "Pending", membership: "None", trips: 2, spend: 1698, status: "Active", documents: [{ type: "Driving licence", name: "DL-TG0611XXXX", status: "Pending" }] },
    { id: "C-007", name: "Karthik Rao", phone: "9849078901", email: "karthik.rao@example.in", area: "Secunderabad", joined: iso(-320), kycStatus: "Verified", membership: "Commute Pro", trips: 43, spend: 31760, status: "Active", bikeId: "EV-008", documents: [{ type: "Driving licence", name: "DL-TG0419XXXX", status: "Verified" }] },
    { id: "C-008", name: "Ananya Iyer", phone: "9849089012", email: "ananya.iyer@example.in", area: "Madhapur", joined: iso(-26), kycStatus: "Verified", membership: "Ride+", trips: 4, spend: 2780, status: "Active", documents: [{ type: "Driving licence", name: "DL-TG0215XXXX", status: "Verified" }] },
    { id: "C-009", name: "Vikram Singh", phone: "9849090123", email: "vikram.s@example.in", area: "Kukatpally", joined: iso(-60), kycStatus: "Rejected", membership: "None", trips: 0, spend: 0, status: "Blocked", documents: [{ type: "Driving licence", name: "Expired", status: "Rejected" }] },
    { id: "C-010", name: "Meera Joshi", phone: "9849010234", email: "meera.j@example.in", area: "Gachibowli", joined: iso(-15), kycStatus: "Verified", membership: "None", trips: 3, spend: 2240, status: "Active", documents: [{ type: "Driving licence", name: "DL-TG0722XXXX", status: "Verified" }] },
    { id: "C-011", name: "Rahul Teja", phone: "9849021345", email: "rahul.teja@example.in", area: "Financial District", joined: iso(-112), kycStatus: "Verified", membership: "Delivery Max", trips: 37, spend: 26880, status: "Active", documents: [{ type: "Driving licence", name: "DL-TG0518XXXX", status: "Verified" }] },
    { id: "C-012", name: "Fatima Begum", phone: "9849032456", email: "fatima.b@example.in", area: "Secunderabad", joined: iso(-5), kycStatus: "Pending", membership: "None", trips: 1, spend: 599, status: "Active", documents: [{ type: "Driving licence", name: "Awaiting review", status: "Pending" }] },
  ],
  riders: [
    { id: "D-01", name: "Arjun Kumar", phone: "9849022334", zone: "West Hyderabad", rating: 4.9, status: "On task", tasksDone: 428, earningsToday: 1450, deliveriesToday: 7, vehicle: "EV Cargo · TG 09 CG 4410", joined: iso(-420) },
    { id: "D-02", name: "Ravi Teja", phone: "9849033445", zone: "Central Hyderabad", rating: 4.7, status: "Online", tasksDone: 312, earningsToday: 980, deliveriesToday: 5, vehicle: "EV Lite · TG 09 EV 2256", joined: iso(-250) },
    { id: "D-03", name: "Sana Begum", phone: "9849044556", zone: "Hitech City", rating: 4.8, status: "Online", tasksDone: 267, earningsToday: 1120, deliveriesToday: 6, vehicle: "EV Glide · TG 09 EV 5182", joined: iso(-180) },
    { id: "D-04", name: "Vikram Rao", phone: "9849055667", zone: "Secunderabad", rating: 4.6, status: "Offline", tasksDone: 194, earningsToday: 0, deliveriesToday: 0, vehicle: "EV Sprint · TG 08 EV 1570", joined: iso(-90) },
  ],
  admins: [
    { id: "A-01", name: "Aarav Menon", phone: "9849000001", email: "admin@evrentalhub.in", role: "Super admin", password: "admin123" },
    { id: "A-02", name: "Nisha Kapoor", phone: "9849000002", email: "ops@evrentalhub.in", role: "Operations admin", password: "ops12345" },
  ],
  bookings: [
    { id: "BK-1042", customerId: "C-001", customerName: "Rohan Mehta", bikeId: "EV-002", bikeName: "Astrid Glide", bikeImage: "/images/bike-astrid.jpg", start: iso(-3), end: iso(4), plan: "Weekly", amount: 2694, deposit: 1500, status: "Active", paymentStatus: "Paid", fulfilment: "Doorstep delivery", address: "Flat 704, My Home Avatar, Narsingi, Hyderabad", hubId: "HUB-02", otp: "4821", createdAt: iso(-4) },
    { id: "BK-1041", customerId: "C-002", customerName: "Sneha Reddy", bikeId: "EV-004", bikeName: "Ryder Pro", bikeImage: "/images/bike-ryder.jpg", start: iso(1), end: iso(8), plan: "Weekly", amount: 2994, deposit: 1500, status: "Upcoming", paymentStatus: "Paid", fulfilment: "Hub pickup", address: "Gachibowli, Hyderabad", hubId: "HUB-03", otp: "7293", createdAt: iso(-1) },
    { id: "BK-1040", customerId: "C-003", customerName: "Arjun Kumar", bikeId: "EV-005", bikeName: "Zip Cargo", bikeImage: "/images/bike-cargo.jpg", start: iso(-12), end: iso(18), plan: "Monthly", amount: 12078, deposit: 2000, status: "Active", paymentStatus: "Pending", fulfilment: "Doorstep delivery", address: "KPHB Phase 3, Kukatpally, Hyderabad", hubId: "HUB-05", otp: "3310", createdAt: iso(-13) },
    { id: "BK-1039", customerId: "C-007", customerName: "Karthik Rao", bikeId: "EV-008", bikeName: "Tracker X", bikeImage: "/images/bike-ryder.jpg", start: iso(-9), end: iso(5), plan: "Weekly", amount: 3174, deposit: 1500, status: "Active", paymentStatus: "Paid", fulfilment: "Hub pickup", address: "Secunderabad, Hyderabad", hubId: "HUB-06", otp: "9145", createdAt: iso(-10) },
    { id: "BK-1038", customerId: "C-001", customerName: "Rohan Mehta", bikeId: "EV-001", bikeName: "AMO Jaunty", bikeImage: "/images/bike-amber.jpg", start: iso(-32), end: iso(-25), plan: "Weekly", amount: 2394, deposit: 1500, status: "Completed", paymentStatus: "Paid", fulfilment: "Hub pickup", address: "Madhapur, Hyderabad", hubId: "HUB-01", otp: "1120", createdAt: iso(-33) },
    { id: "BK-1037", customerId: "C-004", customerName: "Priya Nair", bikeId: "EV-009", bikeName: "Sprint One", bikeImage: "/images/bike-astrid.jpg", start: iso(-20), end: iso(-17), plan: "Daily", amount: 379, deposit: 1500, status: "Completed", paymentStatus: "Paid", fulfilment: "Doorstep delivery", address: "Hitech City, Hyderabad", hubId: "HUB-02", otp: "5502", createdAt: iso(-21) },
    { id: "BK-1036", customerId: "C-005", customerName: "Mohammed Ali", bikeId: "EV-015", bikeName: "Vector S", bikeImage: "/images/bike-ryder.jpg", start: iso(-14), end: iso(-12), plan: "Daily", amount: 549, deposit: 1500, status: "Completed", paymentStatus: "Paid", fulfilment: "Hub pickup", address: "Jubilee Hills, Hyderabad", hubId: "HUB-04", otp: "6678", createdAt: iso(-15) },
    { id: "BK-1035", customerId: "C-008", customerName: "Ananya Iyer", bikeId: "EV-007", bikeName: "Nimbus Lite", bikeImage: "/images/bike-astrid.jpg", start: iso(-6), end: iso(-5), plan: "Hourly", amount: 276, deposit: 1000, status: "Completed", paymentStatus: "Paid", fulfilment: "Hub pickup", address: "Madhapur, Hyderabad", hubId: "HUB-01", otp: "4456", createdAt: iso(-6) },
    { id: "BK-1034", customerId: "C-010", customerName: "Meera Joshi", bikeId: "EV-003", bikeName: "BGauss D15", bikeImage: "/images/bike-astrid.jpg", start: iso(-3), end: iso(4), plan: "Weekly", amount: 2145, deposit: 1500, status: "Cancelled", paymentStatus: "Refunded", fulfilment: "Doorstep delivery", address: "Gachibowli, Hyderabad", hubId: "HUB-03", otp: "2277", createdAt: iso(-4) },
    { id: "BK-1033", customerId: "C-011", customerName: "Rahul Teja", bikeId: "EV-010", bikeName: "Cargo Max", bikeImage: "/images/bike-cargo.jpg", start: iso(2), end: iso(32), plan: "Monthly", amount: 13178, deposit: 2000, status: "Upcoming", paymentStatus: "Paid", fulfilment: "Doorstep delivery", address: "Nanakramguda, Financial District, Hyderabad", hubId: "HUB-07", otp: "8803", createdAt: iso(-2) },
  ],
  payments: [
    { id: "PAY-5018", customer: "Rohan Mehta", bookingId: "BK-1042", amount: 4194, method: "UPI", status: "Paid", date: iso(-4), type: "Rental" },
    { id: "PAY-5017", customer: "Sneha Reddy", bookingId: "BK-1041", amount: 4494, method: "Card", status: "Paid", date: iso(-1), type: "Rental" },
    { id: "PAY-5016", customer: "Arjun Kumar", bookingId: "BK-1040", amount: 12078, method: "UPI", status: "Pending", date: iso(-12), type: "Rental" },
    { id: "PAY-5015", customer: "Karthik Rao", bookingId: "BK-1039", amount: 4674, method: "Net banking", status: "Paid", date: iso(-10), type: "Rental" },
    { id: "PAY-5014", customer: "Rohan Mehta", bookingId: "BK-1038", amount: 2394, method: "UPI", status: "Paid", date: iso(-33), type: "Rental" },
    { id: "PAY-5013", customer: "Priya Nair", bookingId: "BK-1037", amount: 1879, method: "Wallet", status: "Paid", date: iso(-21), type: "Rental" },
    { id: "PAY-5012", customer: "Mohammed Ali", bookingId: "BK-1036", amount: 2049, method: "UPI", status: "Paid", date: iso(-15), type: "Rental" },
    { id: "PAY-5011", customer: "Meera Joshi", bookingId: "BK-1034", amount: 2145, method: "Card", status: "Refunded", date: iso(-4), type: "Refund" },
    { id: "PAY-5010", customer: "Ananya Iyer", bookingId: "BK-1035", amount: 276, method: "UPI", status: "Paid", date: iso(-6), type: "Rental" },
    { id: "PAY-5009", customer: "Rahul Teja", bookingId: "BK-1033", amount: 13178, method: "Net banking", status: "Paid", date: iso(-2), type: "Rental" },
    { id: "PAY-5008", customer: "Rohan Mehta", bookingId: "MEM-118", amount: 599, method: "UPI", status: "Paid", date: iso(-25), type: "Membership" },
    { id: "PAY-5007", customer: "Arjun Kumar", bookingId: "BK-1031", amount: 350, method: "UPI", status: "Paid", date: iso(-18), type: "Late fee" },
  ],
  tasks: [
    { id: "TSK-301", type: "Delivery", customer: "Sneha Reddy", phone: "9849023456", address: "Vasavi Nagar, Gachibowli, Hyderabad", bikeName: "Ryder Pro", riderId: "D-01", status: "In progress", time: "Today · 10:30 AM", amount: 149, otp: "7293", notes: "Call on arrival. Handover after OTP." },
    { id: "TSK-302", type: "Pickup", customer: "Rohan Mehta", phone: "9849012345", address: "My Home Avatar, Narsingi, Hyderabad", bikeName: "Astrid Glide", riderId: "D-01", status: "Pending", time: "Today · 4:00 PM", amount: 149, otp: "4821", notes: "Return scheduled. Carry inspection sheet." },
    { id: "TSK-303", type: "Swap", customer: "Arjun Kumar", phone: "9849034567", address: "KPHB Phase 3, Kukatpally, Hyderabad", bikeName: "Zip Cargo", riderId: "D-01", status: "Accepted", time: "Today · 2:15 PM", amount: 99, otp: "3310", notes: "Battery at 24%. Carry one 60V pack." },
    { id: "TSK-304", type: "Delivery", customer: "Karthik Rao", phone: "9849078901", address: "Marredpally, Secunderabad", bikeName: "Sprint One", riderId: "D-02", status: "In progress", time: "Today · 11:00 AM", amount: 149, otp: "9145" },
    { id: "TSK-305", type: "Pickup", customer: "Meera Joshi", phone: "9849010234", address: "Indira Nagar, Gachibowli", bikeName: "BGauss D15", riderId: "D-02", status: "Completed", time: "Yesterday · 6:00 PM", amount: 149, otp: "2277" },
    { id: "TSK-306", type: "Return", customer: "Priya Nair", phone: "9849045678", address: "Cyber Towers, Hitech City", bikeName: "Nimbus Lite", riderId: "D-03", status: "Pending", time: "Tomorrow · 9:00 AM", amount: 99, otp: "5502", notes: "Confirm charging cable is returned." },
    { id: "TSK-307", type: "Delivery", customer: "Ananya Iyer", phone: "9849089012", address: "Ayyappa Society, Madhapur", bikeName: "Pace Mini", riderId: "D-03", status: "Completed", time: "Yesterday · 12:30 PM", amount: 149, otp: "4456" },
    { id: "TSK-308", type: "Swap", customer: "Rahul Teja", phone: "9849021345", address: "Nanakramguda, Financial District", bikeName: "Cargo Max", riderId: "D-04", status: "Pending", time: "Tomorrow · 11:30 AM", amount: 99, otp: "8803" },
  ],
  repairs: [
    { id: "REP-208", bikeId: "EV-011", bikeName: "Metro E1", issue: "Rear brake lever loose, pads worn", severity: "Medium", assigned: "AutoCare Madhapur", status: "In repair", cost: 850, date: iso(-2) },
    { id: "REP-207", bikeId: "EV-005", bikeName: "Zip Cargo", issue: "Cargo box latch broken", severity: "Low", assigned: "Hub workshop KPHB", status: "Reported", cost: 450, date: iso(-1) },
    { id: "REP-206", bikeId: "EV-002", bikeName: "Astrid Glide", issue: "Display flickers at speeds above 45", severity: "Medium", assigned: "Astrid Service Point", status: "Quality check", cost: 1200, date: iso(-4) },
    { id: "REP-205", bikeId: "EV-008", bikeName: "Tracker X", issue: "Front tyre pressure sensor fault", severity: "Low", assigned: "Ryder Service Hub", status: "Resolved", cost: 600, date: iso(-8) },
    { id: "REP-204", bikeId: "EV-001", bikeName: "AMO Jaunty", issue: "Scheduled 5,000 km inspection", severity: "Low", assigned: "Hub workshop Madhapur", status: "Resolved", cost: 350, date: iso(-12) },
    { id: "REP-203", bikeId: "EV-012", bikeName: "Charge GT", issue: "Charger port intermittent connection", severity: "High", assigned: "EV Care Hyderabad", status: "In repair", cost: 1850, date: iso(-3) },
    { id: "REP-202", bikeId: "EV-007", bikeName: "Nimbus Lite", issue: "Kickstand sensor replacement", severity: "Low", assigned: "Hub workshop Madhapur", status: "Resolved", cost: 420, date: iso(-16) },
  ],
  complaints: [
    { id: "CMP-512", customer: "Ananya Iyer", subject: "Battery drains faster than estimated", category: "Battery", priority: "High", status: "Open", date: iso(-1), description: "The Nimbus Lite lost 40% charge over a 12 km ride. Requesting a battery health check.", bikeName: "Nimbus Lite" },
    { id: "CMP-511", customer: "Arjun Kumar", subject: "Cargo box latch is broken", category: "Vehicle condition", priority: "Medium", status: "In review", date: iso(-2), description: "The cargo box does not stay closed over bumps. Need a fix before tomorrow's delivery shift.", bikeName: "Zip Cargo" },
    { id: "CMP-510", customer: "Sneha Reddy", subject: "Delivery arrived 40 minutes late", category: "Delivery", priority: "Medium", status: "In review", date: iso(-3), description: "Scheduled handover was at 10:30 AM but the bike arrived at 11:10 AM.", bikeName: "Ryder Pro" },
    { id: "CMP-509", customer: "Rohan Mehta", subject: "Charger returned without cable", category: "Accessories", priority: "Low", status: "Resolved", date: iso(-9), description: "Portable charger was in the boot. Cable missing at handover.", bikeName: "Astrid Glide" },
    { id: "CMP-508", customer: "Priya Nair", subject: "Refund not reflected yet", category: "Payment", priority: "High", status: "Resolved", date: iso(-14), description: "Cancelled booking refund of ₹1,500 deposit. Refund confirmation requested.", bikeName: "Sprint One" },
    { id: "CMP-507", customer: "Mohammed Ali", subject: "App shows wrong return due date", category: "App issue", priority: "Low", status: "Open", date: iso(-1), description: "Booking summary shows an extra day compared to the invoice.", bikeName: "Vector S" },
  ],
  inspections: [
    { id: "INS-901", bikeId: "EV-001", bikeName: "AMO Jaunty", inspector: "Arjun Kumar", date: iso(-1), score: 94, notes: "All checks passed. Minor cosmetic scratch on left panel.", status: "Passed" },
    { id: "INS-902", bikeId: "EV-002", bikeName: "Astrid Glide", inspector: "Ravi Teja", date: iso(-2), score: 82, notes: "Front tyre at 32 PSI. Battery latch needs attention.", status: "Needs attention" },
    { id: "INS-903", bikeId: "EV-005", bikeName: "Zip Cargo", inspector: "Arjun Kumar", date: iso(-3), score: 88, notes: "Brakes and lights working. Cargo latch reported separately.", status: "Needs attention" },
    { id: "INS-904", bikeId: "EV-008", bikeName: "Tracker X", inspector: "Sana Begum", date: iso(-4), score: 97, notes: "Vehicle returned clean. No structural damage.", status: "Passed" },
    { id: "INS-905", bikeId: "EV-011", bikeName: "Metro E1", inspector: "Ravi Teja", date: iso(-6), score: 61, notes: "Rear brake failure. Vehicle moved to maintenance.", status: "Failed" },
  ],
  parts: [
    { id: "PRT-001", name: "60V 30Ah Li-ion battery pack", category: "Battery", sku: "BAT-60-30", stock: 18, reorder: 8, price: 24500, supplier: "Volt Cells India" },
    { id: "PRT-002", name: "Tubeless tyre 90/90-12", category: "Tyres", sku: "TYR-9090", stock: 6, reorder: 10, price: 1850, supplier: "MRF Mobility" },
    { id: "PRT-003", name: "Disc brake pads (pair)", category: "Brakes", sku: "BRK-DSC-1", stock: 24, reorder: 12, price: 420, supplier: "SafeStop Components" },
    { id: "PRT-004", name: "LED headlamp assembly", category: "Electricals", sku: "ELE-HL-2", stock: 9, reorder: 5, price: 2250, supplier: "Lumina EV" },
    { id: "PRT-005", name: "Throttle with sensor", category: "Controls", sku: "CTL-THR-1", stock: 14, reorder: 6, price: 680, supplier: "Ride Controls" },
    { id: "PRT-006", name: "Portable 3A charger", category: "Charging", sku: "CHG-3A-60", stock: 3, reorder: 8, price: 3200, supplier: "ChargeWell" },
    { id: "PRT-007", name: "Cargo box latch set", category: "Bodywork", sku: "BDY-CRG-L", stock: 11, reorder: 5, price: 380, supplier: "DeliverFit" },
    { id: "PRT-008", name: "Front suspension fork", category: "Suspension", sku: "SUS-FRK-2", stock: 4, reorder: 4, price: 4600, supplier: "SmoothRide" },
    { id: "PRT-009", name: "Digital instrument cluster", category: "Electricals", sku: "ELE-DIS-3", stock: 7, reorder: 3, price: 3850, supplier: "Lumina EV" },
    { id: "PRT-010", name: "Brake lever assembly", category: "Brakes", sku: "BRK-LVR-2", stock: 16, reorder: 8, price: 540, supplier: "SafeStop Components" },
    { id: "PRT-011", name: "Seat cover — weatherproof", category: "Bodywork", sku: "BDY-STC-1", stock: 22, reorder: 10, price: 720, supplier: "DeliverFit" },
    { id: "PRT-012", name: "Motor controller 48V", category: "Electricals", sku: "ELE-MTC-48", stock: 2, reorder: 4, price: 5200, supplier: "Volt Cells India" },
  ],
  requests: [
    { id: "REQ-702", customer: "Rohan Mehta", type: "Extend rental", detail: "Extend Astrid Glide rental by 3 days (BK-1042).", status: "Pending", date: iso(-1) },
    { id: "REQ-701", customer: "Arjun Kumar", type: "Doorstep battery swap", detail: "Need a swapped battery at KPHB Phase 3 today after 5 PM.", status: "Pending", date: iso(0) },
    { id: "REQ-700", customer: "Priya Nair", type: "Hub change", detail: "Change return hub to Hitech City Transit Hub.", status: "Approved", date: iso(-2) },
    { id: "REQ-699", customer: "Ananya Iyer", type: "Invoice copy", detail: "GST invoice for booking BK-1035.", status: "Approved", date: iso(-5) },
    { id: "REQ-698", customer: "Meera Joshi", type: "Refund status", detail: "Cancelled booking BK-1034 deposit refund.", status: "Declined", date: iso(-6) },
  ],
  notifications: [
    { id: "NT-801", title: "Your rental is active", body: "Astrid Glide is yours until 12 Mar. Return at Hitech City Transit Hub.", type: "Rental", time: "12 min ago", read: false, audience: "customer" },
    { id: "NT-802", title: "Battery swap request accepted", body: "Technician assigned. Expected arrival today at 5:30 PM.", type: "System", time: "1 hr ago", read: false, audience: "customer" },
    { id: "NT-803", title: "₹599 cashback credited", body: "Your Ride+ membership cashback has been added to your wallet.", type: "Offer", time: "3 hrs ago", read: true, audience: "customer" },
    { id: "NT-804", title: "New delivery task assigned", body: "TSK-301 · Rider handover to Sneha Reddy at Gachibowli.", type: "System", time: "20 min ago", read: false, audience: "delivery" },
    { id: "NT-805", title: "Documents verified", body: "Your driving licence has been verified. You can accept all tasks.", type: "System", time: "Yesterday", read: true, audience: "delivery" },
    { id: "NT-806", title: "3 KYC applications awaiting review", body: "Review pending customer documents to enable bookings.", type: "System", time: "35 min ago", read: false, audience: "admin" },
    { id: "NT-807", title: "Weekly revenue up 12.4%", body: "Fleet utilisation reached 78%. See Analytics for the full breakdown.", type: "Payment", time: "2 hrs ago", read: true, audience: "admin" },
    { id: "NT-808", title: "Low stock alert", body: "Portable 3A charger stock is below the reorder threshold.", type: "System", time: "4 hrs ago", read: false, audience: "admin" },
    { id: "NT-809", title: "Monsoon riding offer is live", body: "Use code RIDEON to get 15% off weekly rentals.", type: "Offer", time: "Yesterday", read: true, audience: "all" },
  ],
  attendance: [
    { id: "ATT-01", rider: "Arjun Kumar", date: iso(0), checkIn: "08:42 AM", checkOut: "—", status: "Present", hours: 5.2 },
    { id: "ATT-02", rider: "Ravi Teja", date: iso(0), checkIn: "09:12 AM", checkOut: "—", status: "Present", hours: 4.8 },
    { id: "ATT-03", rider: "Sana Begum", date: iso(0), checkIn: "08:58 AM", checkOut: "—", status: "Present", hours: 5 },
    { id: "ATT-04", rider: "Vikram Rao", date: iso(0), checkIn: "—", checkOut: "—", status: "Leave", hours: 0 },
    { id: "ATT-05", rider: "Arjun Kumar", date: iso(-1), checkIn: "08:35 AM", checkOut: "07:10 PM", status: "Present", hours: 10.5 },
    { id: "ATT-06", rider: "Ravi Teja", date: iso(-1), checkIn: "09:40 AM", checkOut: "07:25 PM", status: "Late", hours: 9.7 },
    { id: "ATT-07", rider: "Sana Begum", date: iso(-1), checkIn: "08:50 AM", checkOut: "06:55 PM", status: "Present", hours: 10.1 },
  ],
  reports: [
    { id: "WR-401", rider: "Arjun Kumar", date: iso(0), deliveries: 7, pickups: 2, distance: 96, earnings: 1450, rating: 4.9 },
    { id: "WR-402", rider: "Ravi Teja", date: iso(0), deliveries: 5, pickups: 3, distance: 78, earnings: 980, rating: 4.7 },
    { id: "WR-403", rider: "Sana Begum", date: iso(0), deliveries: 6, pickups: 1, distance: 81, earnings: 1120, rating: 4.8 },
    { id: "WR-404", rider: "Arjun Kumar", date: iso(-1), deliveries: 9, pickups: 2, distance: 112, earnings: 1820, rating: 4.9 },
    { id: "WR-405", rider: "Ravi Teja", date: iso(-1), deliveries: 6, pickups: 1, distance: 84, earnings: 1060, rating: 4.6 },
    { id: "WR-406", rider: "Sana Begum", date: iso(-1), deliveries: 8, pickups: 2, distance: 101, earnings: 1480, rating: 4.8 },
    { id: "WR-407", rider: "Vikram Rao", date: iso(-2), deliveries: 4, pickups: 1, distance: 55, earnings: 680, rating: 4.5 },
  ],
  offers: [
    { id: "OFR-01", title: "First ride, zero worry", code: "RIDEFIRST", detail: "Get 20% off your first rental plus a free doorstep delivery.", discount: "20% off", active: true, color: "yellow" },
    { id: "OFR-02", title: "Delivery partner monthly saver", code: "DELIVERMORE", detail: "₹500 off monthly plans for delivery and gig workers.", discount: "₹500 off", active: true, color: "green" },
    { id: "OFR-03", title: "Refer a rider", code: "RIDER2026", detail: "You and your friend get ₹250 wallet credit each.", discount: "₹250 each", active: true, color: "dark" },
    { id: "OFR-04", title: "Weekend explorer", code: "WEEKEND15", detail: "15% off on daily rentals booked Saturday and Sunday.", discount: "15% off", active: false, color: "yellow" },
  ],
  membershipPlans: [
    { id: "MEM-01", name: "Ride+", price: 599, period: "month", discount: "10% off every rental", perks: ["10% off all rentals", "2 free doorstep deliveries", "Priority battery swaps", "Extended cancellation window"] },
    { id: "MEM-02", name: "Commute Pro", price: 999, period: "month", discount: "18% off + 24 free hours", perks: ["18% off all rentals", "12 free doorstep deliveries", "24 free rental hours", "Free vehicle health checks"], popular: true },
    { id: "MEM-03", name: "Delivery Max", price: 1499, period: "month", discount: "25% off cargo rentals", perks: ["25% off cargo rentals", "Unlimited priority swaps", "Free roadside assistance", "Dedicated rider support"] },
  ],
  settings: {
    company: "EV Rental Hub",
    city: "Hyderabad, Telangana",
    supportPhone: "+91 40 4850 1100",
    supportEmail: "support@evrentalhub.in",
    deliveryFee: 149,
    securityDeposit: 1500,
    lateFee: 200,
    autoApproveKyc: false,
    maintenanceMode: false,
  },
});

export const PLAN_MULTIPLIER: Record<Booking["plan"], number> = {
  Hourly: 1 / 5,
  Daily: 1,
  Weekly: 6,
  Monthly: 22,
};

export const planRate = (bike: Bike, plan: Booking["plan"]) => {
  if (plan === "Hourly") return bike.hourly;
  if (plan === "Daily") return bike.daily;
  if (plan === "Weekly") return bike.weekly;
  return bike.monthly;
};

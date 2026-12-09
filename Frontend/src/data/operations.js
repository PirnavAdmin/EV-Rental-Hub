export const initialInspections = [
  {
    id: "INSP-1001",
    bikeReg: "TS09 EV 1001",
    deliveryPersonId: "DP-001",
    stage: "Before delivery",
    date: new Date().toISOString().slice(0, 10),
    battery: 88,
    health: 96,
    batteryEfficiency: 94,
    odo: 1240,
    brakes: "Pass",
    tyres: "Pass",
    lights: "Pass",
    indicators: "Pass",
    horn: "Pass",
    mirrors: "Pass",
    motor: "Pass",
    acceleration: "Pass",
    charging: "Pass",
    notes: "Routine handover inspection",
    photo: "",
  },
];

export const initialRepairs = [
  {
    id: "REP-1001",
    bikeReg: "TS09 EV 1007",
    issue: "Rear brake feels loose",
    status: "Inspection Required",
    reportedBy: "DP-001",
    mechanic: "",
    reportedDate: new Date().toISOString().slice(0, 10),
    completedDate: "",
    cost: 0,
    partsUsed: [],
    photo: "",
  },
];

export const initialSpareParts = [
  {
    id: "PART-001",
    name: "Brake pads",
    category: "Brakes",
    quantity: 18,
    minimum: 5,
    price: 450,
    supplier: "City EV Spares",
  },
  {
    id: "PART-002",
    name: "Tyre and tube",
    category: "Wheels",
    quantity: 8,
    minimum: 4,
    price: 1850,
    supplier: "GreenWheel Supplies",
  },
  {
    id: "PART-003",
    name: "Headlight assembly",
    category: "Electrical",
    quantity: 3,
    minimum: 4,
    price: 1250,
    supplier: "City EV Spares",
  },
  {
    id: "PART-004",
    name: "Charger",
    category: "Charging",
    quantity: 7,
    minimum: 2,
    price: 2400,
    supplier: "VoltCare",
  },
];

export const initialComplaints = [
  {
    id: "CMP-1001",
    customer: "Sneha Rao",
    bikeReg: "TS09 EV 1002",
    subject: "Charging indicator question",
    details: "Customer requested help understanding the charging indicator.",
    status: "Open",
    date: new Date().toISOString().slice(0, 10),
    reportedBy: "DP-001",
  },
];

export const initialCustomerRequests = [];
export const initialCustomerFeedback = [];

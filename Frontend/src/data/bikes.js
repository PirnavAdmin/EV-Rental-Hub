import olaImage from "../assets/ola-s1-pro.jpg";
import heroImage from "../assets/hero-optima-plus.jpg";
import bajajImage from "../assets/bajaj-chetak.jpg";
import tvsIqubeImage from "../assets/vehicle-tvs-iqube.svg";
import atherImage from "../assets/vehicle-ather-450x.svg";
import chetakImage from "../assets/vehicle-chetak-urbane.svg";
import olaAirImage from "../assets/vehicle-ola-s1-air.svg";
import vidaImage from "../assets/vehicle-vida-v1.svg";
import riverImage from "../assets/vehicle-river-indie.svg";
import ampereImage from "../assets/vehicle-ampere-nexus.svg";
import simpleImage from "../assets/vehicle-simple-one.svg";
import bgaussImage from "../assets/vehicle-bgauss-ruv.svg";
import kineticImage from "../assets/vehicle-kinetic-zulu.svg";
import lineupImage01 from "../assets/lineup-bike-01.jpg";
import lineupImage02 from "../assets/lineup-bike-02.jpg";
import lineupImage04 from "../assets/lineup-bike-04.jpg";
import lineupImage05 from "../assets/lineup-bike-05.jpg";
import lineupImage06 from "../assets/lineup-bike-06.jpg";

export const PHOTO_LABELS = new Map([
  [olaImage, "OLA S1 Pro Gen 1"],
  [heroImage, "Hero Electric Optima Plus"],
  [bajajImage, "Bajaj Chetak Electric scooters"],
  [tvsIqubeImage, "TVS iQube S electric scooter illustration"],
  [atherImage, "Ather 450X electric scooter illustration"],
  [chetakImage, "Bajaj Chetak Urbane electric scooter illustration"],
  [olaAirImage, "Ola S1 Air electric scooter illustration"],
  [vidaImage, "Hero VIDA V1 Plus electric scooter illustration"],
  [riverImage, "River Indie electric scooter illustration"],
  [ampereImage, "Ampere Nexus electric scooter illustration"],
  [simpleImage, "Simple One electric scooter illustration"],
  [bgaussImage, "BGauss RUV 350 electric scooter illustration"],
  [kineticImage, "Kinetic Green Zulu electric scooter illustration"],
]);
const EXTRA_IMAGES = [
  tvsIqubeImage,
  atherImage,
  chetakImage,
  olaAirImage,
  vidaImage,
  riverImage,
  ampereImage,
  simpleImage,
  bgaussImage,
  kineticImage,
];
export const HOME_LINEUP_IMAGES = [
  { src: lineupImage01, label: "Red AMO electric scooter" },
  {
    src: lineupImage02,
    label: "Electric scooters in a sustainability promotion",
  },
  { src: lineupImage04, label: "Dark grey electric scooter" },
  {
    src: lineupImage05,
    label: "White electric scooter in a product promotion",
  },
  { src: lineupImage06, label: "White electric scooter" },
];
export const IMAGES = HOME_LINEUP_IMAGES.map((image) => image.src);
export const PHOTO_CREDITS = [
  {
    model: "OLA S1 Pro Gen 1",
    creator: "SnapMeUp",
    source:
      "https://commons.wikimedia.org/wiki/File:OLA_S1_Pro_Gen_1_Electric_Scooter.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    model: "Hero Electric Optima Plus",
    creator: "Viswaprabha",
    source:
      "https://commons.wikimedia.org/wiki/File:Optima_Plus_(Hero_Electric,_India).jpg",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  {
    model: "Bajaj Chetak Electric scooters",
    creator: "Gpkp",
    source:
      "https://commons.wikimedia.org/wiki/File:Bajaj_Chetak_electric_scooters_(2026)_01.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
];
export const STATUSES = [
  "Available",
  "Booked",
  "Rented",
  "Under Inspection",
  "Under Maintenance",
  "Charging",
  "Battery Replacement Required",
];
const rows = [
  ["AMO", "Inspirer", "TS09 EV 1001", "Available", 88, 96, 1240, "Kukatpally"],
  ["Astrid", "Lite", "TS09 EV 1002", "Rented", 64, 92, 3810, "Miyapur"],
  ["BGauss", "D15", "TS09 EV 1003", "Available", 95, 98, 410, "Ameerpet"],
  ["Ryder", "Swappable", "TS09 EV 1004", "Booked", 72, 94, 2150, "Gachibowli"],
  ["AMO", "Jaunty Plus", "TS09 EV 1005", "Charging", 31, 89, 5230, "Uppal"],
  ["Astrid", "Lite", "TS09 EV 1006", "Rented", 47, 90, 4470, "Kukatpally"],
  [
    "BGauss",
    "B8",
    "TS09 EV 1007",
    "Under Maintenance",
    55,
    81,
    7020,
    "Service Center",
  ],
  ["Ryder", "Swappable", "TS09 EV 1008", "Available", 83, 95, 980, "Ameerpet"],
  [
    "AMO",
    "Inspirer",
    "TS09 EV 1009",
    "Battery Replacement Required",
    12,
    62,
    9150,
    "Miyapur",
  ],
  ["BGauss", "D15", "TS09 EV 1010", "Rented", 58, 93, 2760, "Gachibowli"],
  ["TVS", "iQube S", "TS09 EV 1011", "Available", 97, 98, 180, "Kukatpally"],
  ["Ather", "450X", "TS09 EV 1012", "Available", 92, 96, 340, "Madhapur"],
  [
    "Bajaj",
    "Chetak Urbane",
    "TS09 EV 1013",
    "Available",
    89,
    97,
    520,
    "Miyapur",
  ],
  ["Ola", "S1 Air", "TS09 EV 1014", "Available", 95, 95, 260, "Ameerpet"],
  [
    "Hero",
    "VIDA V1 Plus",
    "TS09 EV 1015",
    "Available",
    86,
    94,
    690,
    "Gachibowli",
  ],
  ["River", "Indie", "TS09 EV 1016", "Available", 91, 98, 430, "Banjara Hills"],
  ["Ampere", "Nexus", "TS09 EV 1017", "Available", 84, 93, 810, "Uppal"],
  ["Simple", "One", "TS09 EV 1018", "Available", 99, 99, 125, "Kondapur"],
  ["BGauss", "RUV 350", "TS09 EV 1019", "Available", 88, 96, 570, "LB Nagar"],
  [
    "Kinetic Green",
    "Zulu",
    "TS09 EV 1020",
    "Available",
    93,
    97,
    295,
    "Secunderabad",
  ],
];
const demoTelemetry = [
  { latitude: 17.4933, longitude: 78.3996, batterySwaps: 28, avgKmPerDay: 34 },
  {
    latitude: 17.4968,
    longitude: 78.3567,
    batterySwaps: 64,
    avgKmPerDay: 42,
    renterCid: "CUS-002",
  },
  { latitude: 17.4375, longitude: 78.4483, batterySwaps: 12, avgKmPerDay: 29 },
  { latitude: 17.4401, longitude: 78.3489, batterySwaps: 42, avgKmPerDay: 38 },
  { latitude: 17.4058, longitude: 78.559, batterySwaps: 83, avgKmPerDay: 46 },
  {
    latitude: 17.4912,
    longitude: 78.4032,
    batterySwaps: 71,
    avgKmPerDay: 31,
    renterCid: "CUS-006",
  },
  { latitude: 17.465, longitude: 78.425, batterySwaps: 105, avgKmPerDay: 0 },
  { latitude: 17.4348, longitude: 78.4515, batterySwaps: 17, avgKmPerDay: 36 },
  { latitude: 17.499, longitude: 78.3525, batterySwaps: 96, avgKmPerDay: 41 },
  {
    latitude: 17.4425,
    longitude: 78.3455,
    batterySwaps: 53,
    avgKmPerDay: 44,
    renterCid: "CUS-010",
  },
  { latitude: 17.4933, longitude: 78.3996, batterySwaps: 6, avgKmPerDay: 0 },
  { latitude: 17.4485, longitude: 78.3908, batterySwaps: 11, avgKmPerDay: 0 },
  { latitude: 17.4968, longitude: 78.3567, batterySwaps: 18, avgKmPerDay: 0 },
  { latitude: 17.4375, longitude: 78.4483, batterySwaps: 9, avgKmPerDay: 0 },
  { latitude: 17.4401, longitude: 78.3489, batterySwaps: 21, avgKmPerDay: 0 },
  { latitude: 17.412, longitude: 78.448, batterySwaps: 14, avgKmPerDay: 0 },
  { latitude: 17.4058, longitude: 78.559, batterySwaps: 25, avgKmPerDay: 0 },
  { latitude: 17.465, longitude: 78.425, batterySwaps: 8, avgKmPerDay: 0 },
  { latitude: 17.348, longitude: 78.552, batterySwaps: 17, avgKmPerDay: 0 },
  { latitude: 17.4399, longitude: 78.4983, batterySwaps: 12, avgKmPerDay: 0 },
];
export const initialBikes = rows.map((r, i) => {
  const lineupImage = HOME_LINEUP_IMAGES[i % HOME_LINEUP_IMAGES.length];
  return {
    id: `EV-${String(i + 1).padStart(3, "0")}`,
    brand: r[0],
    model: r[1],
    reg: r[2],
    status: r[3],
    battery: r[4],
    health: r[5],
    batteryEfficiency: r[5],
    odo: r[6],
    location: r[7],
    weekly: 2000,
    deposit: 5000,
    rider: `DP-00${(i % 6) + 1}`,
    image: lineupImage.src,
    imageLabel: lineupImage.label,
    ...demoTelemetry[i],
  };
});

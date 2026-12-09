import hubImage1 from "../assets/hub-charge-1.jpg";
import hubImage2 from "../assets/hub-charge-2.jpg";
import hubImage3 from "../assets/hub-charge-3.jpg";
import hubImage4 from "../assets/hub-charge-4.jpg";
import hubImage5 from "../assets/hub-charge-5.jpg";

// DEMO DATA: target areas only. Not confirmed stations. No verified addresses, phones or live stock.
export const HUB_IMAGES = [
  hubImage1,
  hubImage2,
  hubImage3,
  hubImage4,
  hubImage5,
];
export const getHubName = (area) => `R-Riders ${area} Hub`;

export const hubs = [
  ["Kukatpally", "Kukatpally, Hyderabad (sample hub)", "+91 90000 00001", 14],
  ["Miyapur", "Miyapur, Hyderabad (sample hub)", "+91 90000 00002", 9],
  ["Ameerpet", "Ameerpet, Hyderabad (sample hub)", "+91 90000 00003", 18],
  ["Gachibowli", "Gachibowli, Hyderabad (sample hub)", "+91 90000 00004", 6],
  ["Uppal", "Uppal, Hyderabad (sample hub)", "+91 90000 00005", 11],
].map((h, i) => ({
  id: `HUB-00${i + 1}`,
  area: h[0],
  name: getHubName(h[0]),
  address: h[1],
  phone: h[2],
  hours: "7:00 AM – 10:00 PM",
  stock: h[3],
  models: "AMO, Astrid, BGauss, Ryder",
  charge: 60,
  status: i === 3 ? "Limited" : "Open",
  image: HUB_IMAGES[i],
}));

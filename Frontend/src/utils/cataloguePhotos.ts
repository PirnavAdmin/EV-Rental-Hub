const models = new Map([
  ["AMO Jaunty", "bike-amber"],
  ["Astrid Glide", "bike-astrid"],
  ["BGauss D15", "scooter-silver"],
  ["Ryder Pro", "bike-ryder"],
  ["Zip Cargo", "bike-cargo"],
  ["Volt Urban", "scooter-yellow"],
  ["Nimbus Lite", "scooter-teal"],
  ["Tracker X", "scooter-red"],
  ["Sprint One", "scooter-blue"],
  ["Cargo Max", "delivery-rider"],
  ["Metro E1", "scooter-pink"],
  ["Charge GT", "hero-bike"],
  ["Hauler 2.0", "delivery-rider"],
  ["Glide Neo", "scooter-red"],
  ["Vector S", "bike-ryder"],
  ["Pace Mini", "scooter-pink"],
]);

const photos = [...new Set(models.values())].map(name => `/images/${name}.jpg`);
export const cataloguePageSize = photos.length;

export function cataloguePhoto(path: string, name?: string | null) {
  const local = "/" + path.replace(/^\//, "");
  if (!photos.includes(local)) return;
  const model = models.get(name?.trim() ?? "");
  return model && local.startsWith("/images/bike-") ? `/images/${model}.jpg` : local;
}

// Reserve each model's first choice before filling duplicate slots.
export function cardPhotos<T extends { image: string }>(items: T[], exclude = "") {
  const used = new Set([exclude]);
  const spare = photos.filter(photo => photo !== exclude && !items.some(item => item.image === photo));
  return items.map(item => {
    if (!photos.includes(item.image)) return item;
    if (used.has(item.image)) return { ...item, image: spare.shift() ?? item.image };
    used.add(item.image);
    return item;
  });
}

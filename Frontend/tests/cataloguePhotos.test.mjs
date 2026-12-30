import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cataloguePhoto, cardPhotos, cataloguePageSize } from "../src/utils/cataloguePhotos.ts";

test("a full page uses twelve distinct local photos", () => {
  const cards = Array.from({ length: 12 }, () => ({ image: "/images/bike-amber.jpg" }));
  const images = cardPhotos(cards).map(card => card.image);
  assert.equal(cataloguePageSize, 12);
  assert.equal(new Set(images.map(path => readFileSync("public" + path, "base64"))).size, 12);
});

test("filtered cards reserve preferred photos and leave uploads intact", () => {
  const image = cataloguePhoto("/images/bike-astrid.jpg", "Sprint One");
  const upload = { image: "/uploads/custom.jpg" };
  const cards = cardPhotos([{ image }, { image }, upload], "/images/bike-amber.jpg");
  assert.equal(cards[0].image, "/images/scooter-blue.jpg");
  assert.notEqual(cards[1].image, image);
  assert.notEqual(cards[1].image, "/images/bike-amber.jpg");
  assert.equal(cards[2], upload);
});

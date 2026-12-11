import { nanoid } from "nanoid";
import db from "./index.js";

const existing = db.prepare("SELECT COUNT(*) as c FROM seed_listings").get();
if (existing.c > 0) {
  console.log("Seed listings already seeded. Skipping.");
} else {
  const anyUser = db.prepare("SELECT id FROM users LIMIT 1").get();
  const sellerId = anyUser ? anyUser.id : "system";

  const listings = [
    {
      seller_name: "Ramesh Patil",
      seller_type: "Farmer",
      crop: "Tomato",
      variety: "Arka Rakshak (disease-resistant hybrid)",
      price_per_kg: 450,
      quantity_kg: 20,
      location: "Nashik, Maharashtra",
      description: "High-yield hybrid, resistant to early blight and bacterial wilt.",
      recommended: 1,
    },
    {
      seller_name: "Green Valley Nursery",
      seller_type: "Nursery",
      crop: "Spinach",
      variety: "All Green",
      price_per_kg: 180,
      quantity_kg: 50,
      location: "Pune, Maharashtra",
      description: "Fast-germinating, good for both summer and winter sowing.",
      recommended: 1,
    },
    {
      seller_name: "Suresh Deshmukh",
      seller_type: "Farmer",
      crop: "Wheat",
      variety: "HD-2967",
      price_per_kg: 55,
      quantity_kg: 200,
      location: "Nagpur, Maharashtra",
      description: "Rust-resistant, high-yielding variety recommended locally.",
      recommended: 1,
    },
    {
      seller_name: "Sunrise Nursery & Seeds",
      seller_type: "Nursery",
      crop: "Lettuce",
      variety: "Simpson Elite",
      price_per_kg: 320,
      quantity_kg: 15,
      location: "Satara, Maharashtra",
      description: "Slow-bolting variety with good downy mildew tolerance.",
      recommended: 0,
    },
  ];

  const insert = db.prepare(
    `INSERT INTO seed_listings
      (id, seller_id, seller_name, seller_type, crop, variety, price_per_kg, quantity_kg, location, description, recommended)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const l of listings) {
    insert.run(
      nanoid(),
      sellerId,
      l.seller_name,
      l.seller_type,
      l.crop,
      l.variety,
      l.price_per_kg,
      l.quantity_kg,
      l.location,
      l.description,
      l.recommended
    );
  }

  console.log(`Seeded ${listings.length} seed listings.`);
}

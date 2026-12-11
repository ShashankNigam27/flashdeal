import "dotenv/config";
import pg from "pg";
import bcrypt from "bcrypt";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOADTEST_DIR = path.join(__dirname, "..", "..", "loadtest");

const PRODUCTS = [
  [
    "Pixel Nova 8 Smartphone",
    "6.4-inch OLED phone with 128GB storage, 50MP camera and all-day battery.",
    3499900,
  ],
  [
    "Galaxy Edge A55",
    "Android smartphone with 120Hz display, 256GB storage and fast charging.",
    2899900,
  ],
  [
    "iBook Air 13 Laptop",
    "Thin and light laptop with 16GB RAM, 512GB SSD and 15-hour battery life.",
    8999900,
  ],
  [
    "ThinkWork X1 Laptop",
    "Business laptop with Intel Core i7, 16GB RAM and a backlit keyboard.",
    7499900,
  ],
  [
    "SoundPods Pro",
    "Wireless earbuds with active noise cancellation and 30-hour battery case.",
    1299900,
  ],
  [
    "BassBoom Over-Ear Headphones",
    "Noise-cancelling over-ear Bluetooth headphones with deep bass and soft cushions.",
    899900,
  ],
  [
    "StudioBuds Lite",
    "Budget true-wireless earbuds with clear calls and sweat resistance for workouts.",
    249900,
  ],
  [
    "FitPulse Smartwatch",
    "Fitness smartwatch tracking heart rate, steps, sleep and GPS runs.",
    499900,
  ],
  [
    "Stride Runner 5 Shoes",
    "Lightweight running shoes with cushioned soles for long-distance road running.",
    599900,
  ],
  [
    "TrailGrip Hiking Boots",
    "Waterproof hiking boots with strong grip for mountain trails.",
    749900,
  ],
  [
    "UrbanWalk Sneakers",
    "Casual everyday sneakers in white leather, comfortable for walking.",
    349900,
  ],
  [
    "PowerVault 20000 Power Bank",
    "20000mAh power bank with 65W fast charging for phones and laptops.",
    299900,
  ],
  [
    "ClearView 27 Monitor",
    "27-inch 4K IPS monitor for designers and coding, with USB-C.",
    2499900,
  ],
  [
    "KeyFlow Mechanical Keyboard",
    "RGB mechanical keyboard with tactile switches for typing and gaming.",
    449900,
  ],
  [
    "GlideMouse Wireless",
    "Ergonomic wireless mouse with silent clicks and long battery life.",
    129900,
  ],
  [
    "SnapShot Mirrorless Camera",
    "24MP mirrorless camera with 4K video for travel and vlogging.",
    5499900,
  ],
  [
    "BrewMaster Coffee Machine",
    "Automatic espresso machine with milk frother for cafe-style coffee at home.",
    1899900,
  ],
  [
    "AirPure Air Purifier",
    "HEPA air purifier that removes dust, smoke and pollen from medium rooms.",
    1099900,
  ],
  [
    "GameStation Controller",
    "Wireless game controller with haptic feedback, compatible with PC and console.",
    549900,
  ],
  [
    "CampLite Backpack 40L",
    "Durable 40-litre travel backpack with laptop sleeve and rain cover.",
    249900,
  ],
];

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

async function seed() {
  await client.connect();

  //we empty all the seeded data and reset ids to 1 so the seed can be re run again safely
  await client.query(
    "TRUNCATE orders, sales, products, users RESTART IDENTITY CASCADE",
  );

  //hash the password
  const hashedPw = await bcrypt.hash("Password@$9590", 10);

  //insert a user (admin) and hashedPW
  await client.query(
    `INSERT INTO users(email, password_hash, role) VALUES ($1, $2, 'admin')`,
    ["admin@flashdeal.dev", hashedPw],
  );
  console.log("admin created");

  //creating 1000 customers in batches of 100
  const customerIds = [];
  const TOTAL = 1000;
  const BATCH = 100;

  for (let start = 1; start <= TOTAL; start += BATCH) {
    const values = [];
    const placeholders = [];

    for (let i = start; i < start + BATCH; i++) {
      const p = values.length;
      placeholders.push(`($${p + 1}, $${p + 2})`);
      values.push(`user${i}@load.test`, hashedPw);
    }

    const { rows } = await client.query(
      `INSERT INTO users(email, password_hash) 
        VALUES ${placeholders.join(", ")}
        RETURNING id`,
      values,
    );

    customerIds.push(...rows.map((r) => r.id));
  }
  console.log(`customers created: ${customerIds.length}`);

  //creating products
  for (const [name, description, price] of PRODUCTS) {
    await client.query(
      `INSERT INTO products(name, description, price_paise) VALUES ($1, $2, $3)`,
      [name, description, price],
    );
  }
  console.log(`products created : ${PRODUCTS.length}`);

  //creating sale

  await client.query(
    `INSERT INTO sales(product_id, sale_price_paise, total_stock, stock_remaining, starts_at, ends_at)
    VALUES ($1, $2,$3,$4,now(), now() + interval '24 hours')`,
    [1, 2999900, 50, 50],
  );
  console.log("sale created");

  //creating tokens
  const tokens = [];
  customerIds.forEach((id) => {
    const payload = { sub: id, role: "customer" };
    const secret = process.env.JWT_SECRET;
    const options = { expiresIn: "7d" };
    const token = jwt.sign(payload, secret, options);

    tokens.push(token);
  });

  const tokensFile = path.join(LOADTEST_DIR, "tokens.json");
  await fs.writeFile(tokensFile, JSON.stringify(tokens));
  console.log(`tokens written : ${tokens.length}`);
}
seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.end());

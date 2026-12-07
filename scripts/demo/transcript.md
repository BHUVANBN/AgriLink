# AgriLink README video: narration script

One block per segment. Make **one MP3 per block** in ElevenLabs and name it with the
segment id, e.g. `00_title.mp3`, `s01_landing.mp3`. Put them in `scripts/demo/out/audio/`.

- Use the same voice and settings for every file. Leave no long silence at the start or end.
- Each block is written to fit inside its clip. If a reading runs longer, the video holds the
  last frame until the narration finishes, so nothing gets cut off.
- Chapter cards and the photo-credits card have no narration.
- Pronunciation: Mysuru "MY-soo-roo", Hunsur "HOON-soor", Siddaraju "SID-da-RAA-ju",
  Javaregowda "JAA-va-ray-GOW-da", Mahadevappa "ma-HAA-day-VAP-pa", ragi "RAA-gee", RTC "R-T-C".

Clip length is shown for each block.

---

### 00_title (title card, ~10 s)
AgriLink: one platform for the farm, the market and the land. Let's walk through it, using a demo village near Mysuru.

---

## Chapter 1: Farmer onboarding

### s01_landing (30 s)
This is AgriLink, built for small farmers around Mysuru. The landing page explains the four pillars: land integration on the blockchain, crop price prediction, a marketplace for farm inputs, and government scheme discovery. Anyone can browse the marketplace before signing up: seeds, fertilisers, tools and equipment from verified local suppliers.

### s02_register (38 s)
Let's onboard a new farmer, Siddaraju, from Bilikere in Hunsur taluk. He chooses a farmer account and enters his name, email, phone number and a password. AgriLink emails him a six-digit code, and once he confirms it, his account is created. He signs in and lands on his dashboard, which reminds him that verification is still pending.

### s03_kyc (39 s)
Verification is the trust layer of the platform. Siddaraju uploads his Aadhaar card and his RTC, the Karnataka land record from Bhoomi. Tesseract reads the documents, and a Groq language model turns the text into fields: name, date of birth, survey number, extent and crops. The names on both documents match, so his KYC is approved automatically. These are specimen documents, not real records.

---

## Chapter 2: Farm intelligence

### s04_overview (30 s)
Now let's switch to Mahadevappa Gowda, who has been using AgriLink for a while. His overview greets him by name and shows his verified status, today's weather and a satellite view of his land. The notification centre collects everything in one place: order updates, supplier replies, scheme alerts and KYC decisions.

### s05_land (28 s)
The land page maps his survey parcel on satellite imagery. The boundary comes from his land sketch, so the area, survey number and village are tied to his verified record. The integration hub then finds neighbouring farmers with verified land who are open to farming together.

### s06_prices (29 s)
Market AI helps him decide when to sell. He picks oil seeds, groundnut, and Mysuru district. AgriLink pulls daily mandi prices from the government's data.gov.in feed, shows the monthly averages, and charts the history with a forecast for the coming months.

### s07_weather (16 s)
The weather page uses Open-Meteo for his exact location: today's conditions, farm advice such as whether it's a good day to spray, and a seven-day forecast.

### s08_schemes (22 s)
Government schemes are matched to his profile: PM-KISAN, crop insurance, the Kisan Credit Card, solar pumps and more. He can adjust his land size, category and income to see what he qualifies for.

---

## Chapter 3: Input marketplace

### s09_shop (51 s)
In the marketplace, Mahadevappa browses by category: seeds, then equipment. He opens a one-acre drip irrigation kit from Mysuru Farm Tools and Machinery, with its price, the supplier and reviews from other farmers. Before buying, he asks the supplier a question: can they install it on his four and a half acres, and will they help with the drip-irrigation subsidy paperwork? The question goes straight to the supplier's inbox. Then he adds the kit to his cart.

### s10_checkout (38 s)
At checkout he enters his delivery address in Hunsur and pays through Razorpay. The demo runs in Razorpay's test mode, so we choose net banking and approve the payment on a test bank page. The payment is verified on the server, the order is confirmed, and it appears in his order history with the full breakdown.

### s11_groupbuy (32 s)
Group buying lets neighbours pool their orders to unlock a lower price. This ragi seed order needs five hundred kilos to reach the deal price. Mahadevappa pledges fifty kilos and gives his delivery address. If the target is reached, everyone pays the discounted price. If it isn't, nobody is charged.

### s12_orders (24 s)
His orders page tracks every purchase from placed to delivered. The wishlist keeps items for later, and Messages holds his conversations with suppliers, including the question he just sent about the drip kit.

---

## Chapter 4: Land integration on Polygon

### s13_propose (78 s)
Now the core idea of AgriLink: land integration. Small neighbouring plots are more productive when they're farmed together, but farmers need an agreement they can trust. Mahadevappa proposes one to his neighbour, Javaregowda. He sets his revenue share at fifty-eight percent, so his partner gets forty-two, and chooses a twelve-month season. AgriLink generates the full agreement, naming both parties, their survey numbers, the shares and the terms. He reads it, enters his password to sign, and sends the proposal. Behind the scenes, the document is stored on IPFS, and its fingerprint is recorded with his signature in a smart contract on the Polygon test network. The agreement now waits for his partner's signature.

### s14_sign (82 s)
Javaregowda is notified about the proposal. He opens the land integration hub and reviews the agreement. The sign button stays disabled until the document has loaded, so nobody signs something they haven't seen. He reads through the terms, confirms with his password, and signs. His signature is recorded on Polygon as well. The agreement is now fully executed, and the transaction list shows both the proposal and the signature, each linked to the public block explorer. Either farmer can revoke it later, and that would be recorded on the chain too, with a reason. Because the record lives on a public blockchain, anyone can verify the agreement independently of AgriLink.

---

## Chapter 5: Supplier workspace

### s15_supplier (31 s)
Now the supplier side. Syed runs Mysuru Farm Tools and Machinery. His dashboard shows revenue, active products, orders to handle and his verification status, with a sales chart and quick links to common tasks. The analytics page breaks down revenue over time and trade volume by product.

### s16_product (55 s)
Adding a product is quick. Syed lists a solar insect light trap: its name, category and unit, a description, search tags, the selling price and MRP, stock, a reorder level and weight. Once the product is created, he uploads a photo. New products start as drafts, so nothing reaches farmers by accident. Back in his catalogue, he publishes it, and the trap is now live in the marketplace.

### s17_orders (32 s)
Mahadevappa's drip kit order is already waiting. Syed finds it by its order number and moves it through the pipeline: confirmed, processing, shipped. Each step notifies the farmer. The inventory log records every stock change and why it happened.

### s18_engage (69 s)
Suppliers stay in touch with the farmers they serve. In the inquiries inbox, Syed answers Mahadevappa's question: free installation near Mysuru, and help preparing the subsidy file. On the reviews page, he filters to reviews without a reply and thanks a farmer publicly. Finally, he starts a group deal for the new solar trap. If twenty traps are pledged within fourteen days, every farmer pays two thousand nine hundred and fifty rupees instead of three thousand four hundred and fifty. The deal now appears in the farmers' community buying hub.

---

## Chapter 6: Admin console

### s19_kyc (46 s)
Finally, the admin console. The KYC queue holds the applications that need a person to look at them. Rangaswamy's land record names him "H. Rangaswamy, son of Honnaiah", so the automatic name match is only seventy-eight percent, and he's sent for manual review instead of being approved. Raitha Mitra Agro Traders, a new supplier, has uploaded a GST certificate, a trade licence, a fertiliser dealer authorisation and an owner ID. The admin checks them, adds a note, and approves the business.

### s20_admin (77 s)
The overview shows platform totals and the health of every service. Admins can search and filter all users, and suspend an account if needed. They can see every order and payment on the platform, filter transactions by status, and issue refunds. Moderation handles reviews that have been reported. The schemes list is kept up to date from official government sources. Broadcast sends an announcement to every farmer, here a high-priority notice about ragi procurement at the minimum support price. Every admin action is written to an audit trail, and the system configuration page shows how each service is running.

---

### architecture (architecture card, ~30 s)
Under the hood, AgriLink is a set of microservices behind a single nginx gateway. The Next.js web app talks to services for accounts, farmers, suppliers, the marketplace and notifications, plus a Python machine-learning service and a blockchain service. They communicate through Kafka events, each one has its own Postgres database, and everything runs on free tiers.

### outro (closing card, ~10 s)
That's AgriLink. The code, the setup guide and the documentation are all in this repository. Thanks for watching.

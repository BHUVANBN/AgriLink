# 🌾 AgriLink

A platform for Karnataka farmers and agri-input suppliers:

- **Farmers** verify identity and land (Aadhaar + RTC via OCR / Bhoomi), map their parcel, discover eligible government schemes, see crop price forecasts and weather, buy inputs, and pool land with neighbours under **agreements recorded on a public blockchain**.
- **Suppliers** pass KYC, list products, manage stock and fulfil orders.
- **Admins** run the KYC queue, users, schemes, broadcasts and audit logs.

Everything runs on **free tiers or self-hosted open-source software** — no paid services required.

## 🎬 Demo

A 10-minute narrated walkthrough of every feature, using demo farmers, suppliers and an admin in Mysuru district:

https://github.com/user-attachments/assets/dd50ac32-7ff8-4d3f-9237-251dbbe1f4c5

| Chapter | What you'll see |
|---|---|
| 1. Farmer onboarding | Registration with email OTP; Aadhaar + RTC upload, OCR extraction and automatic KYC approval |
| 2. Farm intelligence | Dashboard, satellite land map, crop price history and forecast, weather advice, matched government schemes |
| 3. Input marketplace | Browsing, asking a supplier, Razorpay checkout (test mode), group buying, orders and messages |
| 4. Land integration | A land-pooling agreement proposed and counter-signed, recorded on Polygon Amoy with the document on IPFS |
| 5. Supplier workspace | Dashboard and analytics, adding and publishing a product, order fulfilment, inventory log, replies, group deals |
| 6. Admin console | KYC review (auto-match vs manual review), users, orders, payments, moderation, schemes, broadcasts, audit trail |

All people, farms and businesses in the demo are fictional, and the identity and land documents shown are marked SPECIMEN. The recording scripts and the demo seed live in [`scripts/demo/`](scripts/demo/).

---

## Architecture

```
Browser ──HTTPS──► Caddy (free Let's Encrypt TLS)
                     ├─► Next.js web (:3000)
                     └─► Nginx API gateway (:8080)  rate limits · blocks /*/internal/* · WebSockets
                           ├─ /auth          Auth (4001)          users, OTP, JWT, admin, audit
                           ├─ /farmer        Farmer (4002)        KYC docs, land, schemes, weather
                           ├─ /supplier      Supplier (4003)      catalogue, stock, supplier orders
                           ├─ /marketplace   Marketplace (4004)   cart, orders, Razorpay, reviews
                           ├─ /notification  Notification (4005)  Kafka → Socket.IO / email / SMS
                           ├─ /ml            ML (4006, FastAPI)   OCR, Bhoomi, schemes, forecasts
                           └─ /blockchain    Blockchain (4007)    relayer → LandAgreementRegistry
         Kafka (KRaft) — domain events      Valkey — revocation, rate limits, cache, Socket.IO fan-out
         Postgres (Neon free or self-hosted) — one database per service
```

| Concern | Free component |
|---|---|
| Databases | Neon free tier, or self-hosted Postgres (`--profile localdb`) |
| Cache / sessions / pub-sub | Valkey (BSD Redis fork) |
| Events | Apache Kafka in KRaft mode (no ZooKeeper) |
| Files | Cloudinary free — KYC docs stored **private**, served via 15-min signed links |
| OCR / extraction | Google Vision free quota + Groq free tier, Tesseract fallback |
| Payments | Razorpay test mode (+ webhook) |
| Blockchain | Polygon **Amoy** testnet (faucet-funded), Pinata free IPFS |
| TLS | Caddy + Let's Encrypt |
| Hosting | Any free VM (e.g. Oracle Cloud Always Free ARM, 4 vCPU / 24 GB) |

### Reliability

- **No lost events.** Every service that publishes domain events uses an outbox (`@agrilink/platform`): if Kafka is unavailable the event is stored in that service's database and delivered when Kafka recovers. Paid-order and COD `order.placed` events are written in the *same database transaction* as the order change. Consumers are idempotent and supervised (auto-restart after broker failures).
- **Revocation everywhere.** Logout / password change / suspension invalidate sessions immediately in all Node services and the ML service (Valkey-backed).

### Key flows

- **Auth**: 15-minute access token + 7-day refresh token in HttpOnly cookies. The web app refreshes transparently on 401 (`apps/web/lib/authRefresh.ts`). The auth service mirrors each user's `tokenVersion` / suspension into Valkey, and **every service** checks it (`@agrilink/auth-middleware`), so logout, password change and suspension take effect immediately platform-wide.
- **Checkout**: the browser sends only product IDs + quantities. The marketplace re-prices everything from the supplier catalogue (`POST /supplier/products/public/quote`), checks stock, applies the supplier's GST config and creates one order per supplier. One Razorpay payment covers the whole checkout; the amount is always computed server-side. Payment is confirmed by checkout signature **and** a signed webhook, idempotently, and `order.placed` is published exactly once per order.
- **KYC**: Aadhaar + RTC are OCR'd; names are matched. Only an **exact** full-name match may auto-approve (`KYC_AUTO_APPROVE`); anything else goes to the admin queue.
- **Land agreements (blockchain)**: see below.

---

## 🔗 Land agreements on-chain

`services/blockchain/contracts/LandAgreementRegistry.sol` (v2) is a tamper-evident registry:

- **Gasless for farmers.** The backend relayer wallet pays gas (free Amoy POL from the faucet). Farmers never need a wallet.
- **Identity bound on-chain.** Each party is `keccak256(userId)`, computed by the contract itself, so a record can't be re-pointed at someone else.
- **Server-built document.** The blockchain service fetches both farmers' KYC-verified names, survey numbers and land extents from the farmer service, generates the agreement text, pins it to IPFS, and stores the CID on-chain. `verifyDocumentCid` proves a PDF/text is the signed one.
- **Re-authentication.** Proposing, signing and revoking all require the farmer's password again. The proposer can only create agreements where they are party 1. Both parties must have approved KYC, and the partner must have opted in.
- **Immutable terms.** Records can be signed, expire or be revoked, but never edited.
- **Operational safety.** Multiple relayers with rotation (`setRelayer`) to retire a leaked key, an emergency `setPaused`, and two-step ownership transfer.

Note: agreement records and the IPFS document are **public and permanent**. They contain names, survey numbers and land extents (which are public in RTCs anyway), never Aadhaar data.

### Deploy the contract (free)

```bash
# 1. Create a dedicated wallet, put its key in .env → BLOCKCHAIN_ADMIN_PRIVATE_KEY
# 2. Fund it with free test POL: https://faucet.polygon.technology  (network: Amoy)
make contract-compile
make contract-test          # or: pnpm test:contracts
make contract-deploy-amoy   # prints the address and writes services/blockchain/deployments/amoy.json
# 3. .env → BLOCKCHAIN_CONTRACT_ADDRESS=<printed address>
# 4. (optional, free) verify source: cd services/blockchain && npx hardhat verify --network amoy <address>
```

Local chain for development: `cd services/blockchain && npx hardhat node`, then `make contract-deploy-local` and set `BLOCKCHAIN_NETWORK=localhost`.

`GET /blockchain/health` shows the relayer balance. Top it up from the faucet when it runs low.

---

## Local development

Requires Node 20+, pnpm 9 (`corepack enable`), Docker and Python 3.12 for the ML service tests.

```bash
cp .env.example .env          # fill in values (make secrets prints random ones)
make setup                    # install, build shared packages, generate Prisma clients, compile contract
make db-migrate               # create/sync tables in the databases from .env
make infra                    # Valkey, Kafka, ML service, gateway on :8080 (Docker)
make dev                      # all Node services + web (http://localhost:3000)
```

Swagger UIs: `make docs` (direct service ports, local only).

### Tests

```bash
make test            # unit tests: auth middleware, auth, farmer, supplier, marketplace, notification
make test-contracts  # Hardhat tests for LandAgreementRegistry
make test-ml         # forecasting, Aadhaar checksum/parser and mandi-feed tests
make lint            # TypeScript typecheck of every service
make ci              # all of the above
```

---

## 🚀 Deploy for free (single VM)

1. **Get a free VM.** Oracle Cloud *Always Free* Ampere A1 (4 OCPU / 24 GB) is plenty. Open ports 80/443. Install Docker.
2. **DNS.** Point two names at the VM, e.g. `app.example.com` (web) and `api.example.com` (API). A free domain or a free DuckDNS subdomain works.
3. **Configure.**
   ```bash
   git clone <repo> agrilink && cd agrilink
   cp .env.example .env && make secrets >> .env   # then edit .env
   ```
   For production set:
   - `NODE_ENV=production`
   - `WEB_DOMAIN`, `API_DOMAIN`, `ACME_EMAIL`
   - `NEXT_PUBLIC_API_URL=https://api.example.com`
   - `CORS_ORIGINS=https://app.example.com`
   - the database URLs (Neon) or `--profile localdb`
   - Razorpay keys plus the webhook secret
   - Cloudinary, Pinata and the blockchain settings
   - `DATA_GOV_IN_API_KEY` (free, from data.gov.in) for daily mandi prices
4. **Create tables:** `make db-migrate`
5. **Start:** `make up-https`. Caddy obtains certificates automatically.
6. **Seed price history (once)** — the data folder is kept out of the image, so mount it for this one run:
   ```bash
   docker compose -f infrastructure/docker-compose.yml --env-file .env run --rm --no-deps \
     -v "$PWD/services/ml_service/data:/app/data:ro" ml-service python -I scripts/import_agmarknet_to_postgres.py
   ```
7. **Razorpay webhook:** add `https://api.example.com/marketplace/payment/webhook` with events `payment.captured` and `order.paid`.

### Crop prices

- History: Karnataka Agmarknet data for 2022–2026 ships in `services/ml_service/data/` and is loaded once (step 6 above).
- Daily updates: the old `api.agmarknet.gov.in` API has been retired, so the ML service pulls the day's mandi prices from data.gov.in at 19:30 IST (`mandi_feed.py`, scheduled in `scheduler.py`) and then sends farmers an in-app digest of the week's biggest price rises. An admin can trigger a refresh with `POST /ml/predict/refresh`.
- Gaps (days the service was down, or between the bundled history and setup): `docker compose -f infrastructure/docker-compose.yml --env-file .env exec ml-service python -I scripts/backfill_mandi_history.py` fills from the day after the last stored date, skipping days already present, so it can be re-run. It is slow on the public sample key (10 rows per request); a personal data.gov.in key makes it ~90× faster.
- The prices page reads `GET /ml/predict/history` (monthly averages + a 4-month forecast) — the browser never calls government APIs directly.

### Scaling

- All HTTP services are stateless (sessions live in JWT + Valkey; rate limits are Valkey-backed). Scale one with `make scale S=marketplace-service N=3`. Nginx round-robins across replicas.
- Kafka topics default to 3 partitions, so up to 3 replicas of a consumer share the work. Consumers are idempotent (Kafka is at-least-once).
- Socket.IO uses the Valkey adapter, so a notification reaches the user whichever replica they're connected to. The gateway pins each client to one replica for the long-polling fallback.
- **Blockchain service:** keep one replica per relayer key (one nonce sequence). For more throughput, add relayer wallets with `EXTRA_RELAYERS` at deploy time and run one replica per key.
- When one VM is no longer enough, the same images run on any orchestrator. `infrastructure/terraform` is an AWS EKS reference, and it is **not free**.

### Monitoring (free, self-hosted)

`make monitoring` starts Prometheus, Alertmanager and Grafana (`--profile monitoring`).

- Every service exposes `/metrics` on the internal network only (the gateway returns 404 for it).
- Grafana (`http://localhost:3001`, user `admin` / `GRAFANA_PASSWORD`) ships with an **AgriLink — Platform overview** dashboard: request rate, p95 latency, 5xx by route, outbox backlog, email/SMS delivery, memory, event-loop lag, headless browsers, relayer balance.
- Alerts (emailed via your SMTP to `ALERT_EMAIL`): service down, error rate > 5 %, p95 > 3 s, events stuck in the outbox, relayer wallet < 0.2 POL, email/SMS failures > 20 %.
- On a server, reach the UIs through an SSH tunnel: `ssh -L 3001:localhost:3001 -L 9090:localhost:9090 your-vm`.

### KYC documents & OCR

- Aadhaar numbers are **never stored or returned in full** — only `XXXX XXXX 1234` and whether the Verhoeff checksum passed (which also catches OCR misreads).
- Unreadable documents are rejected with a clear "upload a clearer copy" message instead of being marked verified; for RTCs the farmer can use *Fetch from Bhoomi* instead.
- Measure OCR accuracy on your own labelled samples (keep real scans out of git):
  ```bash
  docker run --rm -v $PWD/samples:/samples --env-file .env agrilink/ml python scripts/eval_ocr.py /samples
  ```
  See `services/ml_service/scripts/eval_ocr.py` for the expected-JSON format.

### Operations

- `make ps`, `make logs S=marketplace-service`, `docker compose … --profile tools up -d kafka-ui` (Kafka UI on 127.0.0.1:8090).
- Backups: Neon has point-in-time restore on the free tier. For `localdb`, schedule `pg_dump` (cron) to another free bucket.
- Free-tier limits to watch:
  - Gmail SMTP: about 500 mails/day. Broadcasts use in-app notifications unless `BROADCAST_EMAIL=true`.
  - Google Vision: 1,000 units/month.
  - Pinata: 1 GB.
  - Neon: compute hours.

---

## Repository layout

```
apps/web                    Next.js 15 frontend
packages/auth-middleware    shared JWT + revocation middleware, internal-key guard
packages/types              shared DTOs / event types
services/auth|farmer|supplier|marketplace|notification   Fastify services (Prisma/Postgres)
services/blockchain         Hardhat contract + relayer service (viem, Pinata)
services/ml_service         FastAPI: OCR, Bhoomi scraper, schemes, forecasting
infrastructure/             docker-compose, Nginx gateway, Caddy, Dockerfiles
```

## Image credits

Product photos in the demo data come from [Wikimedia Commons](https://commons.wikimedia.org/) and are used under their Creative Commons licences:

| Photo | Author | Licence |
|---|---|---|
| [Food grain finger millet.jpg](https://commons.wikimedia.org/wiki/File:Food_grain_finger_millet.jpg) | Sengai Podhuvan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Ponni paddy seed.JPG](https://commons.wikimedia.org/wiki/File:Ponni_paddy_seed.JPG) | Vijayakumarblathur | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Groundnut Seed.jpg](https://commons.wikimedia.org/wiki/File:Groundnut_Seed.jpg) | Iwai-Dialax | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| [Tomato plant 2026 G3.jpg](https://commons.wikimedia.org/wiki/File:Tomato_plant_2026_G3.jpg) | George Chernilevsky | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| [Banana sapling.jpg](https://commons.wikimedia.org/wiki/File:Banana_sapling.jpg) | USHA A | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Amit Yadav Sugarcane F1000009.jpg](https://commons.wikimedia.org/wiki/File:Amit_Yadav_Sugarcane_F1000009.jpg) | Amityadav8 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| [An organic Manure (Vermi Compost).JPG](https://commons.wikimedia.org/wiki/File:An_organic_Manure_(Vermi_Compost).JPG) | Thamizhpparithi Maari | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Sacks Of Organic Manure Ready for Agricultural Use.jpg](https://commons.wikimedia.org/wiki/File:Sacks_Of_Organic_Manure_Ready_for_Agricultural_Use.jpg) | Ini-Idara David | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| [Knapsack sprayer.jpg](https://commons.wikimedia.org/wiki/File:Knapsack_sprayer.jpg) | Safapalanadan94 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Sickle - কাস্তে - DSC00437.jpg](https://commons.wikimedia.org/wiki/File:Sickle_-_%E0%A6%95%E0%A6%BE%E0%A6%B8%E0%A7%8D%E0%A6%A4%E0%A7%87_-_DSC00437.jpg) | ROCKY | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Pruning Shears.jpg](https://commons.wikimedia.org/wiki/File:Pruning_Shears.jpg) | Joe Wise | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Draw hoe and Dutch hoe.jpg](https://commons.wikimedia.org/wiki/File:Draw_hoe_and_Dutch_hoe.jpg) | Batternut | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Power tiller or cultivator.jpg](https://commons.wikimedia.org/wiki/File:Power_tiller_or_cultivator.jpg) | சு.பத்மா | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Drip irrigation (Armenia).jpg](https://commons.wikimedia.org/wiki/File:Drip_irrigation_(Armenia).jpg) | Վոլոդյա Ստեփանյան | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Water pumps lifting water from an open well in Raichur, Karnataka, India.jpg](https://commons.wikimedia.org/wiki/File:Water_pumps_lifting_water_from_an_open_well_in_Raichur,_Karnataka,_India.jpg) | WELL Labs | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Agricultural shade net.jpg](https://commons.wikimedia.org/wiki/File:Agricultural_shade_net.jpg) | Sandhiya Rangasami | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| [Bush-based animal feed pellets.jpg](https://commons.wikimedia.org/wiki/File:Bush-based_animal_feed_pellets.jpg) | GIZ Bush Control and Biomass Utilisation Project | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Azadirachta indica, leaves & fruits.JPG](https://commons.wikimedia.org/wiki/File:Azadirachta_indica,_leaves_%26_fruits.JPG) | Kevinsooryan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Jute sacks.jpg](https://commons.wikimedia.org/wiki/File:Jute_sacks.jpg) | Jemir Shamir | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Ripening rice plants in paddy field, Indonesia.jpg](https://commons.wikimedia.org/wiki/File:Ripening_rice_plants_in_paddy_field,_Indonesia.jpg) | Undeka 11 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Solar Trap.jpg](https://commons.wikimedia.org/wiki/File:Solar_Trap.jpg) | MGK Solar Trap | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Chaff Cutter.jpg](https://commons.wikimedia.org/wiki/File:Chaff_Cutter.jpg) | Komal Sambhudas | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |

## License

MIT

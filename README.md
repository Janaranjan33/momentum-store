# Momentum Store

Momentum Store is a watch and wall clock storefront. The repository contains a React/Vite client and an Express/Mongoose API. Customers can browse and filter products, manage a bag and wishlist, create an account, save delivery details, and place cash on delivery or Razorpay orders. Administrators can manage the catalog and inventory.

## Stack and requirements

- Node.js 18 or newer and npm
- MongoDB (local or Atlas)
- React 18, Vite 5, Express 4, Mongoose 8
- Optional Razorpay account and API keys for online payment

## Project structure

```text
client/                 React storefront, styles, assets, Vite configuration
  src/features/         Authentication, checkout, and admin UI
  public/assets/        Product images
server/                 Express API
  src/config/           Environment and database setup
  src/models/           User, product, and order schemas
  src/routes/           Auth, products, orders, and admin endpoints
  src/scripts/          Product seeding and administrator setup
render.yaml             Render Blueprint for API and storefront
netlify.toml            Netlify static site configuration
```

## Local development

Install each app’s dependencies:

```sh
cd server
npm install
cd ../client
npm install
```

Create `server/.env` with the following values. Use your own secrets and database URI:

```dotenv
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/watch_store
SESSION_SECRET=replace-with-a-random-secret-of-at-least-32-characters
CLIENT_ORIGIN=http://localhost:5173
RAZORPAY_KEY_ID=rzp_test_replace_me
RAZORPAY_KEY_SECRET=replace_with_razorpay_secret
```

For local Razorpay testing, use the matching **test** key ID and secret from the same Razorpay account. The secret belongs only in `server/.env`; do not put it in `client/.env`, `VITE_*` variables, source code, or public repositories. The API loads `server/.env` at startup, so restart it after changing credentials.

Create `client/.env`:

```dotenv
VITE_API_TARGET=http://localhost:5000
```

Start MongoDB, then run these commands in separate terminals:

```sh
cd server
npm run dev
```

```sh
cd client
npm run dev
```

The Vite client is normally available at `http://localhost:5173`. `GET /api/health` reports API and MongoDB status.

## Catalog and administrator

Seed the starter products once from `server/`:

```sh
npm run seed:products
```

Product details and stock live in MongoDB; images are in `client/public/assets`. Create the first administrator interactively:

```sh
npm run create:admin
```

Public registration only creates customer accounts. Passwords are bcrypt-hashed. Login sessions are stored in MongoDB and use an HTTP-only cookie. Admin catalog routes require an administrator session.

## Razorpay online payments

The browser uses Razorpay Checkout, but the API creates Razorpay orders and verifies the payment signature. Both credentials must be present in the **API environment**:

- `RAZORPAY_KEY_ID`: public checkout key ID (for example, a test key begins with `rzp_test_`)
- `RAZORPAY_KEY_SECRET`: private API secret paired with that key ID

If checkout says online payments are not configured, check these items:

1. Put both values in `server/.env` for local development, not just `client/.env`.
2. Restart the API after editing the file.
3. On Render, add both variables to the `momentum-store-server` API web service environment and redeploy/restart it. `render.yaml` declares them as unsynchronized secrets.
4. Confirm the ID and secret are a matching pair and are both test or both live credentials.
5. Confirm `client/index.html` can load Razorpay Checkout and the browser can reach the API.

The API returns the key ID to Checkout only when creating a payment order. The secret is never sent to the browser. A successful payment is signature-verified before the order is recorded as paid. Cash on delivery remains available as a separate method.

## API routes

All routes are under `/api`:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | API and MongoDB status |
| GET | `/products` | Active product catalog |
| POST | `/auth/register` | Create customer account |
| POST | `/auth/login` | Sign in |
| GET | `/auth/me` | Current session user |
| PATCH | `/auth/profile` | Update profile and saved address |
| GET | `/auth/orders` | Current user’s orders |
| POST | `/orders/payment-order` | Create Razorpay order |
| POST | `/orders` | Verify payment and create order, or create COD order |
| GET/POST/PATCH/DELETE | `/admin/...` | Admin access and catalog management |

## Deployment

### Render Blueprint

Deploy the repository root using `render.yaml`. It defines the Node API (`momentum-store-server`) and static storefront (`momentum-storefront`). Set `MONGO_URI`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET` in the API service environment. Render generates `SESSION_SECRET`. Do not set a fixed `PORT`; Render supplies it. Add any custom storefront HTTPS origin to `CLIENT_ORIGIN` on the API. Ensure MongoDB Atlas permits network access from Render and the configured database user has access to the database.

The Blueprint connects the storefront build’s `VITE_API_BASE_URL` to the API service URL. The API root is the liveness check; `/api/health` also checks MongoDB readiness.

### Netlify storefront

The root `netlify.toml` builds `client/` and publishes `client/dist`. Configure `VITE_API_BASE_URL` as the API’s HTTPS URL without a trailing slash, then rebuild the site. Add the Netlify site’s exact origin to the API’s `CLIENT_ORIGIN`.

### Vercel storefront

Set the Vercel project root directory to `client`; `client/vercel.json` handles client-side routes. Set `VITE_API_BASE_URL` in the Vercel project environment to the API’s HTTPS URL and redeploy after changing it. Add the exact Vercel origin to the API’s `CLIENT_ORIGIN`.

## Security notes

- `.env` files are ignored by Git. Keep secrets out of commits, screenshots, and client environment variables.
- Use HTTPS and matching Razorpay live credentials for production payments.
- Use a unique random `SESSION_SECRET` with at least 32 characters.
- Restrict `CLIENT_ORIGIN` to the storefront origins you operate.

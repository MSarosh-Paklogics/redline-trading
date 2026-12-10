> **Not authoritative.** Generic template kept for reference; it is not Redline's approved architecture. See [../CLAUDE.md](../CLAUDE.md).

# Claude Instructions — Node Backend Template

> Copy this file as `CLAUDE.md` into the root of the Node Backend Template repo.

---

## On Every Session Start

1. Run `find src -type f | sort` to see current project state
2. Understand the layer structure below before writing any code

---

## Core Rules (always active)

- Language: **JavaScript ESM** — `import/export` only, never `require()`
- Package manager: **pnpm**
- All controller functions **must** use `asyncHandler` — never try/catch in controllers
- Throw errors with `new ApiError(statusCode, message)` — never `res.status().json()` for errors
- Respond with `ApiResponse.success(data, message)` — never build raw `{ success, data }` manually
- Validate **every** `req.body` with Joi at the top of the controller — never trust raw input
- Never hardcode role or status strings — import from `ROLES` / `STATUSES` in `src/constants/index.js`
- Passwords: **Argon2** only via `hashPassword`/`verifyPassword` from `src/utils/password.js`
- No comments unless the WHY is non-obvious

---

## Tech Stack

| Concern | Library |
|---|---|
| Runtime | Node.js (ESM) |
| Framework | Express.js v4 |
| Database | MongoDB + Mongoose v6 |
| Auth | JWT — `generateToken`/`createSecretToken` from `src/utils/jwt.js` |
| Password | Argon2 — `hashPassword`/`verifyPassword` from `src/utils/password.js` |
| Validation | Joi v17 — schemas in `src/validations/` |
| Email | Nodemailer — transport in `src/emails/mailer.js` |
| Rate limiting | express-rate-limit |
| Security | helmet, express-mongo-sanitize, xss-clean, hpp |
| Logging | Morgan |
| Dev | nodemon, Prettier, ESLint, Husky |

---

## Folder Structure

```
src/
├── index.js                       # App bootstrap — Express setup, middleware, DB connect, graceful shutdown
│
├── config/
│   └── database.js                # Mongoose connect
│
├── constants/
│   └── index.js                   # ROLES, ADMIN_ROLES, STATUSES — import these, never hardcode strings
│
├── controllers/                   # HTTP layer only — validate input, call service, send response
│   ├── user.controller.js
│   ├── admin.controller.js
│   └── auth.password.controller.js   # Shared forgot/reset password factory
│
├── middleware/
│   ├── user.auth.js               # protect, authorize(role), authorizeSelfOr(role)
│   ├── admin.auth.js              # Admin-specific auth middleware
│   └── errorHandler.js            # Global error handler — handles ApiError, Mongoose errors, 11000
│
├── models/
│   ├── user.model.js
│   └── admin.model.js
│
├── routes/
│   ├── index.js                   # Mounts all routers under /api/v1
│   ├── user.routes.js
│   └── admin.routes.js
│
├── services/                      # Business logic — no req/res, no HTTP concerns
│   ├── user.service.js
│   ├── admin.service.js
│   ├── otp.service.js
│   └── password.service.js
│
├── emails/
│   ├── mailer.js                  # Nodemailer transport
│   ├── auth.emails.js             # Email builders — return { subject, html }
│   └── index.js
│
├── utils/
│   ├── ApiError.js                # throw new ApiError(statusCode, message)
│   ├── ApiResponse.js             # ApiResponse.success(data, message)
│   ├── asyncHandler.js            # Wraps async controller fns — passes errors to next()
│   ├── jwt.js                     # generateToken, createSecretToken
│   ├── pagination.js              # paginate(results, page, limit, total)
│   └── password.js                # hashPassword, verifyPassword (Argon2)
│
└── validations/
    ├── user.validation.js         # Joi schemas for user routes
    ├── admin.validation.js
    └── auth.validation.js
```

---

## Patterns

### Adding a New Resource (e.g. `products`)

```
1. src/models/product.model.js
2. src/validations/product.validation.js   → Joi schemas
3. src/services/product.service.js         → pure business logic
4. src/controllers/product.controller.js   → validate → call service → ApiResponse.success
5. src/routes/product.routes.js            → express.Router() with middleware
6. src/routes/index.js                     → mount the new router
```

### Controller pattern
```js
import * as service from "../services/product.service.js";
import * as validator from "../validations/product.validation.js";
import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";

export const getProducts = asyncHandler(async (req, res) => {
  const result = await service.getProducts(req.query);
  res.json(ApiResponse.success(result, "Products fetched"));
});

export const createProduct = asyncHandler(async (req, res) => {
  const data = await validator.createSchema.validateAsync(req.body);
  const result = await service.createProduct(data);
  res.status(201).json(ApiResponse.success(result, "Product created"));
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const result = await service.deleteProduct(req.params.id);
  if (!result) throw new ApiError(404, "Product not found");
  res.json(ApiResponse.success(null, "Product deleted"));
});
```

### Service pattern
```js
import mongoose from "mongoose";
import Product from "../models/product.model.js";
import { paginate } from "../utils/pagination.js";
import ApiError from "../utils/ApiError.js";

export async function getProducts({ page = 1, limit = 10, search = "" }) {
  const query = search
    ? { name: { $regex: search, $options: "i" } }
    : {};

  const total = await Product.countDocuments(query);
  const results = await Product.find(query)
    .skip((page - 1) * limit)
    .limit(limit)
    .sort({ createdAt: -1 })
    .lean();

  return paginate(results, page, limit, total);
}

export async function deleteProduct(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid ID");
  const result = await Product.findByIdAndDelete(id).lean();
  if (!result) throw new ApiError(404, "Product not found");
  return { deleted: true };
}
```

### Joi validation schema pattern
```js
import Joi from "joi";

export const createSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  price: Joi.number().positive().required(),
  status: Joi.string().valid("active", "inactive"),
});

export const updateSchema = createSchema.fork(["name", "price"], (f) => f.optional());
```

### Route pattern
```js
import express from "express";
import rateLimit from "express-rate-limit";
import { protect, authorize } from "../middleware/user.auth.js";
import * as controller from "../controllers/product.controller.js";

const router = express.Router();

// Public
router.get("/", controller.getProducts);
router.get("/:id", controller.getProductById);

// Protected
router.post("/", protect, authorize("admin"), controller.createProduct);
router.put("/:id", protect, authorize("admin"), controller.updateProduct);
router.delete("/:id", protect, authorize("admin"), controller.deleteProduct);

export default router;
```

### Mongoose model pattern
```js
import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
  },
  { timestamps: true },
);

ProductSchema.set("toJSON", {
  transform: (_doc, ret) => { delete ret.__v; return ret; },
});

export default mongoose.models.Product || mongoose.model("Product", ProductSchema);
```

---

## Auth & Middleware

### Middleware usage
```js
protect                   // verify JWT, attach req.userId + req.user
authorize("admin")        // role check — use ROLES constants, not raw strings
authorizeSelfOr("admin")  // allow if req.userId === req.params.id OR role matches
```

### Throwing errors
```js
throw new ApiError(400, "Validation failed");
throw new ApiError(401, "Unauthorized");
throw new ApiError(403, "Forbidden");
throw new ApiError(404, "Resource not found");
throw new ApiError(409, "Already exists");
```

### The global `errorHandler` middleware handles automatically
- `ApiError` → uses its statusCode and message
- Mongoose `CastError` → 400 Invalid ID
- Mongoose `ValidationError` → 400 with field errors
- Mongo duplicate key (11000) → 409
- Any unhandled error → 500 (message hidden in production)

---

## Constants — always import, never hardcode

```js
import { ROLES, STATUSES } from "../constants/index.js";

// ✅ Correct
if (user.role !== ROLES.ADMIN) throw new ApiError(403, "Forbidden");
await User.findByIdAndUpdate(id, { status: STATUSES.ACTIVE });

// ❌ Wrong
if (user.role !== "admin") ...
await User.findByIdAndUpdate(id, { status: "active" });
```

---

## Conventions

- File names: `kebab-case.js` — `product.controller.js`, `product.service.js`
- Exports: named exports for controllers and services; default export for models and routers
- Services: pure functions — no `req`, `res`, `next` — only business logic and DB calls
- Controllers: thin — validate input, call exactly one service, send response
- Never build `{ success, data, message }` manually — always use `ApiResponse.success()`
- Always `select("-password")` and `.lean()` on user/admin queries
- ObjectId validation before every DB operation: `mongoose.Types.ObjectId.isValid(id)`

---

## Resources in This Template

| Resource | Model | Service | Controller | Routes | Validation |
|---|---|---|---|---|---|
| user | `models/user.model.js` | `services/user.service.js` | `controllers/user.controller.js` | `routes/user.routes.js` | `validations/user.validation.js` |
| admin | `models/admin.model.js` | `services/admin.service.js` | `controllers/admin.controller.js` | `routes/admin.routes.js` | `validations/admin.validation.js` |

_Update this table when you add a new resource._

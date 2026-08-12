# StoreForge Backend Specification

## 1. Overview

This document defines the backend architecture and API contract for StoreForge, a modular commerce platform that supports storefront operations, product management, checkout, order fulfillment, and delivery tracking.

The backend will be built to run on Bun and will communicate with the existing frontend application. The frontend remains a browser-based React app, while the backend will own persistence, validation, authentication, order processing, and delivery simulation logic.

The backend is designed to support:
- multi-tenant store management
- product CRUD and catalog listing
- cart and checkout flows
- order lifecycle tracking
- carrier assignment and live delivery status updates
- admin operations for merchants
- future expansion into real payments, delivery providers, and analytics

---

## 2. Goals and Product Scope

### Primary Goals
1. Provide a secure and predictable API for the frontend application.
2. Persist store data beyond browser localStorage.
3. Support a merchant workflow for store setup, inventory management, and order operations.
4. Support customer order placement and live delivery updates.
5. Prepare the app for future real-world integrations with payment gateways, shipping providers, and analytics tools.

### In Scope
- Store and merchant profile management
- Product catalog CRUD
- Inventory tracking
- Order creation and order status lifecycle
- Delivery/carrier management
- Admin dashboard analytics data
- Session-based authentication and merchant access
- API endpoints for frontend sync and persistence

### Out of Scope for v1
- Real payment processing
- Real map or GPS tracking
- Real courier APIs
- Actual file storage service integration
- Multi-store marketplace with cross-tenant auth
- Advanced marketing automation

---

## 3. Target Architecture

### Runtime
- Bun runtime
- TypeScript preferred for maintainability and safer API contracts
- HTTP server with a lightweight framework such as Elysia or Bun's native server primitives

### Persistence
- SQLite as the default database for local-first backend simplicity and reliability
- Optional migration path to PostgreSQL for production scale if needed later

### Core Components
- API layer: REST endpoints for stores, products, orders, carriers, auth, and health checks
- Business logic layer: validation, pricing, order state transitions, fulfillment rules
- Data access layer: repository or query helpers for DB interaction
- Event/simulation layer: delivery progress updates and ETA calculations
- Auth layer: merchant session verification and route protection

### Recommended Runtime Layout
```text
backend/
  src/
    app.ts
    server.ts
    config.ts
    db/
      schema.ts
      seed.ts
    modules/
      auth/
      stores/
      products/
      orders/
      carriers/
      tracking/
    lib/
      utils.ts
      errors.ts
      validation.ts
    routes/
      index.ts
      health.ts
      auth.ts
      stores.ts
      products.ts
      orders.ts
      carriers.ts
      tracking.ts
```

---

## 4. High-Level System Model

### Entities

#### Merchant
A merchant is the store owner and authenticated user.
Attributes:
- id
- name
- email
- passwordHash
- createdAt
- lastLoginAt
- storeId
- role

#### Store
A store belongs to a merchant and owns the storefront configuration.
Attributes:
- id
- merchantId
- name
- slug
- description
- currency
- contactEmail
- logoUrl
- announcementBar
- theme
- status
- createdAt
- updatedAt

#### Product
Products are listed in the storefront and managed by the merchant.
Attributes:
- id
- storeId
- name
- slug
- description
- price
- compareAtPrice
- category
- images
- tags
- stock
- status
- featured
- createdAt
- updatedAt

#### Customer
Customers are buyers who place orders.
Attributes:
- id
- name
- email
- phone
- address
- createdAt

#### Order
Orders represent a purchase from the storefront.
Attributes:
- id
- storeId
- customerId
- status
- subtotal
- total
- items
- deliveryType
- carrierId
- courierName
- trackingCode
- etaMinutes
- progressPercent
- createdAt
- updatedAt

#### Carrier
Carrier definitions are configurable by the merchant for delivery.
Attributes:
- id
- storeId
- name
- type
- active
- serviceArea
- etaMinutes
- fee
- description

#### Tracking Event
A tracking event shows the timeline of an order's fulfillment journey.
Attributes:
- id
- orderId
- status
- message
- timestamp
- location

---

## 5. Core User Flows

### 5.1 Merchant Onboarding
1. Merchant signs up or logs in.
2. Backend creates a merchant record and default store settings.
3. Merchant configures store name, logo, theme, and currency.
4. Merchant adds initial products.
5. Storefront becomes available to the public.

### 5.2 Product Management
1. Merchant creates or updates a product.
2. Validation confirms required fields are present.
3. Product is persisted and becomes visible or hidden based on status.
4. Inventory changes are reflected in storefront availability.

### 5.3 Customer Checkout
1. Customer browses products and adds items to cart.
2. Customer enters name, email, and address.
3. Checkout API creates an order and precomputes total.
4. Backend assigns a default delivery status and ETA.
5. An order confirmation response is returned to the frontend.

### 5.4 Delivery Tracking
1. Order is created with initial state such as pending or processing.
2. Merchant assigns a carrier or a default service provider.
3. Tracking events are generated as the order progresses through lifecycle states.
4. Frontend polls or receives a tracking update payload to render live progress.

---

## 6. API Design

### 6.1 Base URL
All API routes should begin with:
- /api/v1

Example:
- /api/v1/auth/login
- /api/v1/stores/me
- /api/v1/products
- /api/v1/orders
- /api/v1/carriers
- /api/v1/orders/:id/tracking

### 6.2 Response Format
Use JSON responses in a consistent schema:

Success:
```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully"
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The product name is required"
  }
}
```

### 6.3 HTTP Conventions
- GET: fetch a resource or collection
- POST: create a resource
- PUT/PATCH: update a resource
- DELETE: remove a resource
- 200 OK for successful fetch/update
- 201 Created for new resource creation
- 204 No Content for deletions when appropriate
- 400 invalid input
- 401 unauthenticated
- 403 forbidden
- 404 resource not found
- 409 conflict on duplicates
- 500 server error

---

## 7. Authentication and Authorization

### Authentication Model
The backend will support a simple session-based merchant login for admin access.
Recommended options:
- cookie-based session with HttpOnly, Secure, SameSite=Lax for browser access
- or JWT stored in secure cookie for stateless checks

### Auth Endpoints
- POST /api/v1/auth/register
- POST /api/v1/auth/login
- POST /api/v1/auth/logout
- GET /api/v1/auth/me

### Authorization Rules
- Merchant can access only their own store data.
- Product, order, and carrier endpoints must be scoped by storeId.
- Public storefront endpoints may be read-only without login.
- Admin-only actions such as assigning carriers, updating order status, or deleting products require authenticated merchant session.

---

## 8. Endpoints

### 8.1 Auth
#### POST /api/v1/auth/register
Creates a new merchant account.
Body:
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123"
}
```

#### POST /api/v1/auth/login
Logs in a merchant and returns session data.

#### GET /api/v1/auth/me
Returns authenticated merchant profile.

### 8.2 Stores
#### GET /api/v1/stores/me
Returns current merchant store profile.

#### PATCH /api/v1/stores/me
Updates store configuration.
Body may include:
- name
- description
- currency
- contactEmail
- announcementBar
- theme
- logoUrl

### 8.3 Products
#### GET /api/v1/products
Lists active products for a store, with filters for category, featured, and search terms.

#### GET /api/v1/products/:id
Fetches a single product.

#### POST /api/v1/products
Creates a product.
Required fields:
- name
- price
- description
- category

Optional:
- compareAtPrice
- stock
- images
- tags
- status

#### PATCH /api/v1/products/:id
Updates product fields.

#### DELETE /api/v1/products/:id
Deletes a product or marks it inactive.

### 8.4 Orders
#### GET /api/v1/orders
Returns orders for current store with optional filters.

#### GET /api/v1/orders/:id
Returns one order with nested items and tracking timeline.

#### POST /api/v1/orders
Creates a new order from a customer checkout payload.
Body:
```json
{
  "customer": {
    "name": "Jane Doe",
    "email": "jane@example.com",
    "address": "123 Market St"
  },
  "items": [
    { "productId": "prod_123", "quantity": 2 }
  ],
  "deliveryType": "standard",
  "carrierId": "carrier_1"
}
```

#### PATCH /api/v1/orders/:id/status
Updates order state.
Allowed statuses:
- pending
- processing
- packed
- dispatched
- in_transit
- out_for_delivery
- delivered
- cancelled

#### POST /api/v1/orders/:id/assign-carrier
Assigns a carrier to an order and returns the updated tracking record.

### 8.5 Carriers
#### GET /api/v1/carriers
Returns all carriers configured for the store.

#### POST /api/v1/carriers
Creates a carrier profile.
Body:
```json
{
  "name": "Uber",
  "type": "courier",
  "serviceArea": "Nairobi Central",
  "etaMinutes": 35,
  "fee": 450,
  "active": true,
  "description": "Fast city delivery"
}
```

#### PATCH /api/v1/carriers/:id
Updates a carrier.

#### DELETE /api/v1/carriers/:id
Removes or disables a carrier.

### 8.6 Tracking
#### GET /api/v1/orders/:id/tracking
Returns current delivery stage, ETA, progress, and event history.

#### POST /api/v1/orders/:id/tracking/simulate
Runs a mock progression event for development/demo mode.

---

## 9. Order Lifecycle

The system should model realistic order progression for customer-facing live delivery updates.

### Supported Status Flow
pending -> processing -> packed -> dispatched -> in_transit -> out_for_delivery -> delivered

### Status Rules
- pending: order created but not yet processed
- processing: store is validating items and payment conditions
- packed: items are ready for handoff
- dispatched: courier has accepted the order
- in_transit: package is moving toward destination
- out_for_delivery: courier is near final destination
- delivered: order completed successfully
- cancelled: order rejected or canceled

### ETA Logic
ETA should be calculated based on:
- carrier etaMinutes
- order distance or service area
- time already elapsed in transit
- manual overrides from admin for service exceptions

A simple formula for demo mode can be:
```text
remainingEtaMinutes = max(0, carrier.etaMinutes - elapsedMinutes)
progressPercent = min(100, (elapsedMinutes / totalAssignedWindow) * 100)
```

---

## 10. Delivery Tracking and Carrier Model

### Carrier Requirements
The merchant should be able to add and manage different carriers such as:
- Uber
- Bolt
- Little Cab
- Local Courier
- Express Delivery

Each carrier needs:
- public/merchant-friendly name
- type: courier, taxi, van, bike, express
- active status
- service area
- estimated delivery window
- delivery fee
- description

### Tracking Behavior
The frontend may display:
- current status badge
- ETA countdown
- progress bar
- timeline of events

The backend should expose enough information for the frontend to render that experience without needing to calculate business rules on the client.

---

## 11. Data Validation Rules

### Store Rules
- store name required
- slug unique per merchant
- currency must be in ISO code format
- email must be valid

### Product Rules
- product name required
- price must be positive
- stock must be integer >= 0
- category required if product is active
- at least one image or placeholder image is recommended

### Order Rules
- items array cannot be empty
- each item must reference a valid product
- total must be computed server-side
- shipping method must be valid
- status transitions must follow a valid sequence

### Carrier Rules
- name unique within store
- etaMinutes must be > 0
- fee non-negative

---

## 12. Persistence Model

### Database Design
Use SQLite with tables such as:
- merchants
- stores
- products
- customers
- orders
- order_items
- carriers
- tracking_events
- sessions

### Example Relationships
- one merchant has one store
- one store has many products
- one store has many orders
- one store has many carriers
- one order has many order items
- one order has many tracking events
- one customer can have many orders

### Data Safety
- Never trust frontend state for pricing or inventory validation
- Recompute totals on the backend before storing an order
- Validate stock availability before confirming an order
- Use server-side constraints to prevent invalid status transitions

---

## 13. Frontend-Backend Integration Contract

The frontend currently stores important data in browser localStorage. The backend should eventually become the source of truth, while keeping compatibility with the current app structure.

### Synchronization Model
The frontend can continue to behave in a local-first way but should use the backend API for:
- store settings sync
- product catalog persistence
- order creation and retrieval
- carrier catalog loading
- delivery tracking data

### API Contract Expectations
- The frontend should be able to read persisted entities with GET requests.
- Updates should be done through PATCH or PUT requests.
- API responses should be simple enough to render directly in UI components.
- Error payloads should be human-readable for toast notifications.

### Compatibility Considerations
- Keep IDs as strings to preserve ease of use in the frontend.
- Return dates as ISO strings.
- Include user-readable status labels in API payloads where useful.

---

## 14. Security Requirements

### Minimum Security Requirements
- Password hashing with bcrypt or scrypt
- Session cookies with HttpOnly and Secure flags
- CSRF protection for cookie-based flows if needed
- Input sanitization on all incoming payloads
- Validation on all endpoints
- Authorization checks on every store-scoped request
- No leaking of merchant data across stores

### Data Protection
- Do not expose internal IDs or secrets in public storefront endpoints
- Do not return merchant password hashes or sensitive auth metadata
- Log access failures without exposing sensitive user data

---

## 15. Performance and Scalability

### Performance Targets
- Product list requests should respond in under 200ms in normal local usage
- Store and order data should be fetched and serialized efficiently
- Order tracking requests should be lightweight and quick

### Scalability Strategy
- Index frequently queried fields such as storeId, status, createdAt
- Use pagination for large order and product collections
- Keep delivery progress logic separate from core data writes
- Design routes to be cleanly expandable for future microservice boundaries

---

## 16. Observability and Operations

### Logging
The backend should log:
- failed login attempts
- order creation events
- product update events
- carrier assignment actions
- status transitions
- critical API errors

### Health Checks
Expose:
- GET /api/v1/health
- returns app status, database status, and timestamp

### Monitoring
Future monitoring can include:
- request latency
- error rates by route
- queue or background job health
- store-level activity summary

---

## 17. Seed Data and Demo State

The backend should provide seed data for development and demo usage.

### Seed Data Examples
- one merchant demo account
- one default store
- 8 to 12 demo products
- sample orders with statuses
- sample carriers like Uber and Bolt
- tracking timelines for in-transit and delivered orders

This ensures the frontend can be demoed without requiring manual setup.

---

## 18. Business Rules for Demo Mode

The initial release should support a no-friction simulated commerce workflow.

### Demo Rules
- Orders can be created without real payment authorization.
- Store may use mock delivery fees.
- Tracking status can update by scheduled simulation or manual admin action.
- Frontend can display live ETA updates without backend-integrated real-world map services.

This keeps the project viable as a prototype while still preparing for a real production backend later.

---

## 19. Acceptance Criteria

The backend is considered complete for the prototype stage when:
1. A merchant can register and log in.
2. A store can be created and configured.
3. Products can be created, listed, updated, and deleted.
4. Customer checkout can create an order.
5. Carrier definitions can be created, listed, updated, and removed.
6. Order status can be advanced through the delivery lifecycle.
7. Tracking events are persisted and retrievable.
8. All endpoints behave consistently under validation and authorization checks.
9. The frontend can consume the API without custom hacks or inconsistent payloads.
10. The system supports local demo usage and future production extension.

---

## 20. Recommended Implementation Roadmap

### Phase 1: Core API
- auth endpoints
- store configuration
- product CRUD
- order creation and listing
- health checks

### Phase 2: Fulfillment and Tracking
- carriers
- order status updates
- tracking timeline
- ETA/progress calculations

### Phase 3: Admin Experience
- richer analytics
- report endpoints
- product and revenue summaries
- order search and filters

### Phase 4: Production Readiness
- payment integration
- real shipping APIs
- cloud deployment
- advanced auth and monitoring

---

## 21. Final Architecture Recommendation

For this project, the best fit is:
- Bun runtime
- TypeScript
- Elysia or native Bun server
- SQLite database
- Session-based merchant auth
- REST JSON API
- Store-scoped contracts for order and product access

This model keeps the app easy to build, easy to demo, and easy to evolve into a real commerce backend without adding unnecessary complexity early in the project.

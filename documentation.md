# JZA Driver Frontend API Documentation

This document explains how the API works for the current React Native frontend, from login to drivers, vehicles, vehicle parts, and journeys (A to Z).

It is written for frontend engineers so every field and payload is clear and reusable in TS/TSX.

---

## 1) Base Setup

### 1.1 Base URL

- Config file: `api/config.ts`
- Current base: `BASE_URL = "http://172.20.10.3:9091"`
- Change this per environment.

### 1.2 Auth Token Handling

- API client: `api/client.ts`
- JWT is read from SecureStore key `jza_auth_token` and attached as:
  - `Authorization: Bearer <token>`
- On any `401` response:
  - token + user are removed from SecureStore
  - `auth-expired` event is emitted (app logs out globally)

### 1.3 Standard Frontend Result Pattern

Most API wrappers return:

- success:
  - `{ success: true, data: T }` or `{ success: true }`
- failure:
  - `{ success: false, error: string }`

Use this consistently in screens:

```ts
const res = await someApiCall();
if (!res.success) {
  showApiError(res.error);
  return;
}
// use res.data
```

---

## 2) Login (Start Here)

Source: `api/auth.ts`

### 2.1 Login Payload

`POST /auth/login`

```json
{
  "username": "string",
  "password": "string"
}
```

### 2.2 Login Response

```json
{
  "token": "jwt-token",
  "user": {
    "id": "uuid",
    "companyId": "uuid",
    "companyName": "string",
    "companyLogoUrl": "string|null",
    "username": "string",
    "fullName": "string",
    "email": "string",
    "phoneNumber": "string",
    "avatarUrl": "string|null",
    "userType": "DRIVER|INTERNAL_USER",
    "owner": true,
    "active": true,
    "driverDetails": {
      "driverDetailsId": "uuid",
      "licenseNumber": "string",
      "nationalId": "string",
      "notes": "string"
    },
    "currentDriverAssignment": {
      "assignmentId": "uuid",
      "startAt": "ISO-8601",
      "vehicle": {
        "id": "uuid",
        "code": "string",
        "type": "NORMAL|HEAVY",
        "plateNumber": "string|null",
        "model": "string",
        "description": "string",
        "active": true,
        "horse": {},
        "trailer": {}
      }
    },
    "onActiveJourney": true,
    "activeJourney": {
      "journeyId": "uuid",
      "rootGoJourneyId": "uuid",
      "parentJourneyId": "uuid|null",
      "tripType": "GO|RETURN",
      "journeyStatus": "DRAFT|SCHEDULED|IN_PROGRESS|COMPLETED|CANCELLED",
      "name": "string",
      "fromLocation": "string",
      "toLocation": "string",
      "journeyDate": "ISO-8601",
      "vehicleId": "uuid",
      "vehicleCode": "string"
    }
  }
}
```

### 2.3 Login Error Mapping in Frontend

- `401` / `491`: invalid credentials
- `403`: account inactive/forbidden
- `498` / `499`: session expired
- `>=500`: server error
- no response: network error

---

## 3) Driver List (All Fields + Filters)

Source: `api/drivers.ts`

### 3.1 Endpoint

`GET /users/company/{companyId}/drivers`

### 3.2 Query Params

- `page` (number)
- `size` (number)
- `search` (string)
- `status`:
  - `active`
  - `inactive`
  - `deleted`
- `assigned` (boolean)
  - `true` assigned
  - `false` unassigned
- `activeJourney` (boolean)
  - `true`: has active journey
  - `false`: no active journey

### 3.3 Frontend Filter Types

- `DriverStatusFilter = "all" | "active" | "inactive" | "deleted"`
- `DriverAssignedFilter = "all" | "assigned" | "unassigned"`

### 3.4 Response Shape

```json
{
  "totalCount": 120,
  "page": 0,
  "size": 15,
  "totalPages": 8,
  "items": [ApiUser]
}
```

`items` are the same user shape as login `user`.

### 3.5 Fetch All Pages Helper

`getAllCompanyDrivers(companyId, filters, pageSize=100)` loops all pages and returns merged `items`.

---

## 4) Driver Creation (How You Did It)

Source: `api/register-driver.ts`

### 4.1 Endpoint

`POST /drivers/register` (multipart/form-data)

### 4.2 Payload Contract (Frontend Model)

```ts
type RegisterDriverPayload = {
  companyId: string;
  username: string;
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  email: string;
  password: string;
  otp: null;
  vehicleId: string | null;
  avatarFile?: FileEntry | null;
  driverDetails: {
    licenseNumber: string;
    nationalId: string;
    notes: string;
  } | null;
  documents: Array<{
    id: string; // local only
    name: string;
    files: FileEntry[];
  }>;
};
```

### 4.3 Multipart Build Rules

Form parts:

- `payload`: JSON string containing:
  - basic fields
  - `driverDetails`
  - `documents: [{ name, fileIndexes }]`
- `avatarFile` (optional)
- `files` (repeated)

Important:

- file order in `files[]` must match `documents[].fileIndexes`
- for multipart calls, `Content-Type` is deleted in `transformRequest` so RN sets boundary automatically

---

## 5) Driver Details / Profile APIs

Source: `api/driver-detail.ts`

### 5.1 Full Driver Profile

`GET /drivers/users/{userId}/full-profile`

Returns:

- user base info
- `driverDetails`
- `driverDocuments`
- `currentAssignment` (vehicle + horse + trailer + docs)

### 5.2 Driver State Actions

- `POST /users/{userId}/activate`
- `POST /users/{userId}/deactivate`
- `POST /users/{userId}/delete` (soft delete)

### 5.3 Driver Details Upsert

`POST /drivers/details`

Payload:

```json
{
  "userId": "uuid",
  "licenseNumber": "string",
  "nationalId": "string",
  "notes": "string"
}
```

### 5.4 Driver Documents Upload

`POST /drivers/documents` (multipart)

Fields:

- `driverDetailsId`
- `name`
- `files[]`

### 5.5 Patch Driver Profile (with optional avatar)

`PATCH /drivers/users/{userId}/profile` (multipart)

- `payload` JSON
- optional `avatarFile`

Patch payload may include:

- `fullName`, `countryCode`, `phoneNumber`, `email`, `password`
- `clearAvatar`
- nested `driverDetails` fields

### 5.6 Delete Documents

- `DELETE /drivers/users/{userId}/documents/{driverDocumentId}`
- `DELETE /drivers/users/{userId}/document-files/{driverDocumentFileId}`

---

## 6) Vehicles APIs (Fleet)

Source: `api/vehicles.ts`

### 6.1 List Vehicles

`GET /vehicles/company/{companyId}`

Filters:

- `status=active|inactive` (omit for all)
- `assignedDriver=true|false`

### 6.2 Vehicle CRUD-like Actions

- create: `POST /vehicles`
- activate: `POST /vehicles/{vehicleId}/activate`
- deactivate: `POST /vehicles/{vehicleId}/deactivate`
- freeze (soft delete): `POST /vehicles/{vehicleId}/freeze`

### 6.3 Driver/Trailer Assignment Actions

- assign driver: `POST /vehicles/assign-driver`
- unassign driver: `POST /vehicles/{vehicleId}/unassign-driver`
- assign trailer: `POST /vehicles/{vehicleId}/assign-trailer/{trailerId}`
- unassign trailer: `POST /vehicles/{vehicleId}/unassign-trailer`
- swap trailers: `POST /vehicles/swap-trailers`
- swap drivers: `POST /vehicles/swap-drivers`

### 6.4 Vehicle History

- `GET /vehicles/{vehicleId}/history`
- `GET /vehicles/{vehicleId}/driver-history`
- `GET /vehicles/drivers/{driverUserId}/assignment-history`

---

## 7) Vehicle Parts (Horse/Trailer) APIs

Source: `api/vehicle-parts.ts`

### 7.1 List Parts

`GET /vehicles/parts`

Query:

- `companyId` (required)
- `partType=HORSE|TRAILER` (optional)
- `assigned=true|false` (optional)

### 7.2 Create Part

- JSON: `POST /vehicles/parts`
- Multipart register: `POST /vehicles/parts/register`
  - `payload` JSON with `documents[{name,fileIndexes}]`
  - `files[]` ordered by fileIndexes

### 7.3 Part State Actions

- `POST /vehicles/parts/{id}/activate`
- `POST /vehicles/parts/{id}/deactivate`
- `POST /vehicles/parts/{id}/freeze`
- `POST /vehicles/parts/{id}/delete`

### 7.4 Part History

- `GET /vehicles/parts/{vehiclePartId}/history`

---

## 8) Journeys A to Z (Complete Flow)

Source: `api/journeys.ts`

## 8.1 Core Types

- `JourneyTripTypeApi = "GO" | "RETURN"`
- `JourneyStatusApi = "DRAFT" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"`
- `JourneyListFilterApi = "ALL" | "CURRENT_MONTH" | "ACTIVE" | "COMPLETED"`

`JourneyResponse` includes:

- ids (`id`, `companyId`, `parentJourneyId`)
- route/date/times (`fromLocation`, `toLocation`, `journeyDate`, `arrivalAt`)
- money (`price`, `returnPrice`)
- planning (`estimatedLitres`, `estimatedKm`)
- assignment (`vehicleId`, `vehicleCode`, `assignedDriverUserId`, `assignedDriverName`)
- extras:
  - `documents`
  - `expenses`
  - `fuelFillings`
  - `returnLeg` summary (GO rows)
  - `is_complited` (backend spelling)

---

### 8.2 Create GO Journey

- JSON: `POST /journeys` with `CreateGoJourneyPayload`
- Multipart: `createGoJourneyMultipart(...)`
  - `payload` JSON (`journey` + `documents`)
  - `files[]`

---

### 8.3 Create RETURN Journey

- JSON: `POST /journeys/{parentGoJourneyId}/return`
- Multipart: `createReturnJourneyMultipart(...)`
  - same fileIndexes pattern
  - optional `parentJourneyId` in payload must match URL if sent

---

### 8.4 List Journeys

`GET /journeys/company/{companyId}`

Frontend supports:

- `listFilter`
- `tripType`
- `vehicleId`
- driver filter alias:
  - `assignedDriverUserId`
  - `driverId`
  - if both are sent, must match
- `page`, `size`, `sort`

Current client forces:

- `parentJourneyId = null` (parent/go rows only)

Driver login behavior:

- if logged-in user is DRIVER, frontend sends `assignedDriverUserId = user.id`

---

### 8.5 Journey Details + Round Trip

- single row: `GET /journeys/{journeyId}`
- go+return: `GET /journeys/{goJourneyId}/round-trip`

---

### 8.6 Journey Documents

`POST /journeys/documents` (multipart)

Fields:

- `journeyId`
- `name`
- `files[]`

---

### 8.7 Journey Expenses

`POST /journeys/{journeyId}/expenses` (multipart)

Form:

- `payload: { expense: { ... } }`
- optional `files[]`

Expense payload:

```json
{
  "occurredOn": "GO|RETURN",
  "expenseType": "string",
  "amount": 12345,
  "description": "string|null",
  "referenceNumber": "string|null"
}
```

---

### 8.8 Journey Fuel Fillings

`POST /journeys/{journeyId}/fuel-fillings` (multipart)

Form:

- `payload: { fuel: { ... } }`
- optional `files[]`

Fuel payload:

```json
{
  "occurredOn": "GO|RETURN",
  "litres": 120.5,
  "placeFilled": "string",
  "description": "string|null",
  "referenceNumber": "string|null"
}
```

---

### 8.9 Journey Status + History

- update status:
  - `POST /journeys/{journeyId}/status`
  - body: `{ "status": "IN_PROGRESS" }`
- history:
  - `GET /journeys/{journeyId}/history`

Return-leg workflow rules in frontend helper:

- cannot set return to COMPLETED if go not COMPLETED
- cannot set return to IN_PROGRESS while go is IN_PROGRESS

---

### 8.10 Dashboard Summary (Boss)

`GET /journeys/company/{companyId}/dashboard-summary`

Query:

- `month` (`yyyy-MM`)
- or `fromDate`/`toDate`
- `vehicleId`
- `assignedDriverUserId` / `driverId` alias

Response fields used:

- `totalJourneys`
- `activeJourneysAllTime`
- `activeJourneysThisMonth`
- `vehicleUsageSummary`
- `assignedDriversSummary`
- `onTimeDeliveryPercentage`
- `leadActiveRouteSummary`
- `revenueBeforeExpense`
- `totalExpense`
- `revenueAfterExpense`

---

### 8.11 Vehicle Contribution Report

`GET /journeys/company/{companyId}/vehicle-contribution-summary`

Query:

- `year` (optional)
- `month` (optional 1..12)
- if one provided, provide both

Response:

- `year`, `month`
- `vehicles[]`:
  - `vehicleId`
  - `vehicleCode`
  - `routesCount`
  - `revenue`
  - `expense`
  - `netRevenue`

---

## 9) Reusable TS Models for Frontend

Use these aliases in app feature modules:

```ts
export type ApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export type ApiMutationResult =
  | { success: true }
  | { success: false; error: string };
```

Recommended split:

- `types/auth.ts`: `LoginPayload`, `LoginResponse`, `ApiUser`
- `types/driver.ts`: list/profile/detail/document types
- `types/journey.ts`: all journey + dashboard + report contracts
- `types/vehicle.ts`: vehicle + assignment + history
- `types/vehiclePart.ts`: part + part history

---

## 10) Frontend Handling Rules (Practical)

1. Always guard result:
   - `if (!res.success) showApiError(res.error);`
2. For multipart:
   - append files in deterministic order
   - use `fileIndexes` in payload
3. For URL rendering:
   - use `resolveUrl(...)` for relative media paths
4. For list/detail consistency:
   - list can be partial (e.g. lightweight fields); detail/round-trip for full rendering
5. For driver alias filters:
   - send one of `assignedDriverUserId` or `driverId`, or same value for both

---

## 11) End-to-End Journey Flow (UI Sequence)

1. Login (`/auth/login`)
2. Load drivers/vehicles for assignment
3. Create GO journey (JSON or multipart)
4. Optional upload journey docs
5. Track workflow status/history
6. Create RETURN journey linked to GO
7. Add expenses and fuel fillings (with optional files) to journey rows
8. Read round-trip data for detail screen
9. Use dashboard/report endpoints for boss overview and vehicle contribution report

---

If you want, I can also generate a second file `documentation-openapi-like.md` with each endpoint in strict API table format (method, path, headers, query, body, success, errors) so backend and frontend can review line-by-line quickly.

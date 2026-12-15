# Firestore Security Specification

This document defines the data invariants, malicious "Dirty Dozen" payloads, and the test assertions to ensure a zero-trust architecture for the **Singularity: Hardened Golden Army Mesh** database.

## 1. Data Invariants

1. **Owner-Locked Access**: Every `tacticalLayout` must be owned by the authenticated user who created it (`userId == request.auth.uid`). Users can only query, read, update, or delete their own layouts.
2. **Volumetric Protection**: Any input string (such as `name`, `description`, `nodesJson`) must be tightly restricted in size (e.g., `name` <= 100 chars, `nodesJson` <= 50,000 chars) to prevent resource exhaustion attacks.
3. **Immutable Identity**: Once created, the `userId` field of a layout must be immutable and cannot be reassigned or spoofed.
4. **Temporal Consistency**: The `createdAt` and `updatedAt` timestamps must strictly validate against the server's time (`request.time`).
5. **ID Integrity**: Document IDs and route/path variables must adhere to strict alpha-numeric format.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following payloads represent specific penetration vectors designed to break Identity, Integrity, and State:

### Payload 1: Identity Spoofing (Foreign UID)
```json
{
  "id": "layout_1",
  "name": "Spoofed Layout",
  "userId": "victim_uid_123",
  "nodesJson": "[]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2026-07-14T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (User cannot create a document with another user's `userId`)*

### Payload 2: Ghost Field Injection (Shadow Keys)
```json
{
  "id": "layout_1",
  "name": "Ghost Field Layout",
  "userId": "attacker_uid",
  "nodesJson": "[]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2026-07-14T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z",
  "isAdminLayout": true
}
```
*Expected: PERMISSION_DENIED (No ghost fields allowed outside whitelisted schema)*

### Payload 3: Excessively Large Fields (Denial of Wallet)
```json
{
  "id": "layout_1",
  "name": "AverylongnameexceedingonehundredcharactersfortestingpurposesAverylongnameexceedingonehundredcharactersfortestingpurposes",
  "userId": "attacker_uid",
  "nodesJson": "[]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2026-07-14T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (Name length > 100)*

### Payload 4: Invalid Path/Document ID Injection
```json
{
  "id": "invalid/path/poisoning",
  "name": "Poison ID",
  "userId": "attacker_uid",
  "nodesJson": "[]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2026-07-14T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (Path variables must match regex `^[a-zA-Z0-9_\-]+$`)*

### Payload 5: Spoofed User Email Verification Attack
An unverified Google account trying to mutate database states:
*Auth Token: `{ uid: "attacker_uid", email: "victim@company.com", email_verified: false }`*
*Expected: PERMISSION_DENIED (All writes require verified email)*

### Payload 6: Unauthenticated Layout Read
Attempting to list layouts or read layout `layout_99` without an auth header.
*Expected: PERMISSION_DENIED (All reads/writes require active sign-in)*

### Payload 7: Client-provided Future Timestamp Manipulation (createdAt)
```json
{
  "id": "layout_1",
  "name": "Time-Travel Layout",
  "userId": "attacker_uid",
  "nodesJson": "[]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2030-01-01T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (`createdAt` must match server `request.time`)*

### Payload 8: Immutable Field Modification (userId takeover)
```json
// existing: { userId: "original_uid", name: "Safe" }
// update request:
{
  "id": "layout_1",
  "name": "Modified Name",
  "userId": "attacker_uid",
  "nodesJson": "[]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2026-07-14T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (`userId` field is immutable)*

### Payload 9: Malicious Large Nodes Data (> 50KB)
```json
{
  "id": "layout_1",
  "name": "Large Payload",
  "userId": "attacker_uid",
  "nodesJson": "[...55,000 character string...]",
  "jammingZonesJson": "[]",
  "probesJson": "[]",
  "createdAt": "2026-07-14T00:00:00Z",
  "updatedAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (`nodesJson` must be <= 50,000 characters)*

### Payload 10: Missing Required Properties
```json
{
  "id": "layout_1",
  "name": "Incomplete Layout",
  "userId": "attacker_uid",
  "createdAt": "2026-07-14T00:00:00Z"
}
```
*Expected: PERMISSION_DENIED (Must possess all required schema keys)*

### Payload 11: Foreign Layout Read
User `uid_b` attempting to `get` document `layouts/uid_a_layout_1`.
*Expected: PERMISSION_DENIED (Owner checking prevents cross-user reading)*

### Payload 12: Null Authentication Bypass Attempt
Injecting `request.auth` block with mock null UID or custom spoofed roles.
*Expected: PERMISSION_DENIED (Blocked by robust default-deny rule)*

---

## 3. Test Runner Definition

The testing patterns are designed to lock down these behaviors. In-memory validation is run using client-side pre-guards in our React model, while Firestore Rules strictly enforce security constraints server-side.

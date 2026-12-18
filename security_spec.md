# Firestore Security Specification (National ISP Commercial Suite)

## 1. Data Invariants
- Every document in `ispTenants`, `corporateAccounts`, `nttnLinks`, `fieldWorkOrders`, `tvCustomChannels`, `tvViewerPrefs`, `iigServices`, `iigPopLatencies`, `iigQuoteRequests`, and `iigSectionConfig` must have a strictly valid `ownerId` matching `request.auth.uid` on creation, and `ownerId` + `createdAt` are immutable on updates.
- Every document ID path variable must satisfy `^[a-zA-Z0-9_\-]+$` with length <= 128 characters.
- `tvCustomChannels` enforces `https?://` stream URLs, valid enum categories/qualities, and string length limits; `tvViewerPrefs/{userId}` locks doc ID `{userId}` to `request.auth.uid` (unless admin) and bounds `favoriteIds` to <= 100 items and `volume` to `0..100`.
- `iigServices` validates bounded `specs` arrays (`size 1..8`, `specs[0] is string`), valid icon/accent enums, and numeric sortOrder (`1..999`); `iigPopLatencies` enforces numeric `avgLatencyMs` (`1..1000`) and routeCategory enum (`Submarine` | `ITC Backup`); `iigQuoteRequests` isolates PII (`businessEmail`, `phoneNumber`, `contactName`) exclusively to document owner or verified admin (`isAdmin()`) and enforces terminal state locking once `status == 'Archived'`; `iigSectionConfig` validates all 9 visibility booleans, hero strings, and bounded `quickStats` (`size 1..6`).
- All `createdAt` and `updatedAt` timestamps must equal `request.time` (server timestamps only).
- `admins/{userId}` is strictly restricted to verified admins (`shakiljr323@gmail.com` with `email_verified == true` or existing `/admins/{uid}`). Users can never self-register as admin.
- All `list` queries explicitly enforce `isAdmin() || resource.data.ownerId == request.auth.uid`.
- Terminal state locking: once `fieldWorkOrders.status == 'Completed'`, non-admins cannot reopen or mutate the job sheet.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read `/ispTenants/t1` with `auth == null`.
2. **Email Spoofing**: Authenticate as `shakiljr323@gmail.com` with `email_verified: false` and read `/admins/uid1`.
3. **Self-Admin Escalation**: Non-admin user creates `/admins/{ownUid}` with `{ role: "super_admin" }`.
4. **Shadow Field Injection**: Create `/ispTenants/t2` with valid fields plus ghost key `isSuperAdmin: true`.
5. **Identity Spoofing on Create**: User A creates `/corporateAccounts/c1` with `ownerId: "user-b"`.
6. **Immutable Field Hijack on Update**: User A updates `/corporateAccounts/c1` changing `ownerId` or `createdAt`.
7. **ID Poisoning**: Create `/nttnLinks/../../../evil` or 200-char junk document ID.
8. **Client Timestamp Forgery**: Create `/nttnLinks/l1` with client-provided `createdAt` != `request.time`.
9. **Value Poisoning / Type Mismatch**: Update `/ispTenants/t1` setting `maxSubscribers: "unlimited"` or 5000-char `brandName`.
10. **Cross-Owner Data Leak (`get` / `list`)**: User B attempts `get` or unfiltered `list` on User A's `/fieldWorkOrders/wo1`.
11. **Terminal State Bypass**: Non-admin updates `/fieldWorkOrders/wo1` after `status == "Completed"` back to `"In Progress"`.
12. **Invalid Enum Injection**: Create `/nttnLinks/l2` with `vendor: "UnknownCarrier"` or `reconciliationStatus: "Approved"`.

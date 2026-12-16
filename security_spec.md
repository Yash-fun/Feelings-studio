# Feelings Studio — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Zero Login for Kids, Strict Isolation for Adults**: Kids use the studio without credentials. All cloud-synced child records live inside `/children/{childId}` and `/children/{childId}/activities/{activityId}`, which are completely inaccessible to unauthenticated users.
2. **Therapist Isolation**: A therapist (`therapistUid`) can ONLY read, list, update, or delete children where `resource.data.therapistUid == request.auth.uid`. Therapist A can never read or query Therapist B's children or activities.
3. **Guardian / Parent Isolation**: A parent or guardian can ONLY read or list a child where their verified email (`request.auth.token.email_verified == true && request.auth.token.email.lower()`) is explicitly listed in `children/{childId}.guardianEmails`. Removing a guardian's email from `children/{childId}` immediately revokes access to every document in `/children/{childId}/activities/*` (Master Gate invariant).
4. **Tiered Write Permissions**:
   - Owning therapist can create/update/delete `children/{childId}`, invite/remove `guardianEmails` (max 4 valid emails), and create/update/delete any activity.
   - Invited guardians can read all activities for their linked child and record creative activities (`episode`, `song`, `film`) created under their own UID, but cannot alter clinical `session` logs, delete activities, or modify `children/{childId}` settings/ownership.
5. **Strict Schema & Immutability**: Every document write validates exact allowed keys (`hasAll` + `hasOnly`), string lengths, regex patterns, numeric ranges, immutable fields (`therapistUid`, `childId`, `createdByUid`, `createdAt`), and server timestamps (`request.time`).

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Child Read**: Anonymous client attempts `get(/children/child-1)` or `list(/children)`.
2. **Cross-Therapist Read**: Therapist B attempts `get(/children/child-of-therapist-A)` or `list(/children)` without filtering to own UID.
3. **Cross-Parent Read**: Parent B attempts `get(/children/child-of-parent-A/activities/act-1)` after only being invited to a different child.
4. **Unverified Email Spoofing**: User with `email_verified: false` and `email: "parent@example.com"` attempts `get(/children/child-1)` where `"parent@example.com"` is in `guardianEmails`.
5. **Revoked Guardian Subcollection Access**: Guardian whose email was removed from `children/child-1.guardianEmails` attempts to read `/children/child-1/activities/act-1`.
6. **Therapist Ownership Hijack on Create**: Therapist B attempts `create(/children/child-x)` with `therapistUid: "therapist-A"`.
7. **Shadow / Ghost Field Injection**: Owning therapist attempts `create` or `update` on `/children/child-1` adding an undeclared field `isAdmin: true`.
8. **Immutable Ownership Tampering on Update**: Owning therapist attempts `update(/children/child-1)` changing `therapistUid` or `createdAt`.
9. **Guardian Privilege Escalation**: Invited guardian attempts `update(/children/child-1)` to edit `guardianEmails` or `nickname`, or attempts to create a clinical `activityType: "session"`.
10. **Array / Value Poisoning**: Therapist attempts `update(/children/child-1)` setting `guardianEmails: ["valid@example.com", "not-an-email-or-huge-payload"]` or 5+ emails.
11. **ID Poisoning / Denial of Wallet**: Authenticated user attempts `create(/children/a...200chars...)` or injects a 5,000-char `notes` string into an activity.
12. **Client Timestamp Forgery & PII Blanket Read**: User attempts `create` with a backdated `createdAt` (`!= request.time`), or User B attempts `get(/users/user-A)` or `list(/users)`.

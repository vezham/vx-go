# Sharing across Vezham apps

Ark snapshot links are implemented in Development. The permission and Drive cases below are a proposal. The public viewer does not enforce account permissions today.

## Decision

Generate an opaque random UUID per share, independent of the file, user, operating system, database and storage provider. Use its 16 bytes encoded as 22 unpadded Base64URL characters. Keep the public share ID stable when storage moves. Never reuse an ID after revocation. Use a separate ID per independently revocable grant or link, so the same Drive file can have several grants.

| Entry point                    | What it grants                                                        | How it works                                                                                                                                                                    |
| ------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `go.vezham.app/ark/<id>#<key>` | Anyone holding the full link can read and import a published snapshot | Ark keeps the 43-character key in the fragment. The viewer maps the ID to the CloudKit record and opens the ciphertext locally.                                                 |
| `go.vezham.app/drive/<id>`     | Proposed managed access to a Drive item                               | A service resolves the share, verifies identity when required and checks effective permissions before returning metadata or content. The URL contains no persistent access key. |
| Copy link for existing access  | No new grant                                                          | Use a managed link. Someone without access may request it. Never silently enable anonymous access.                                                                              |

Choose the access model explicitly when creating a share. A missing fragment on an Ark snapshot is an incomplete link. Do not reinterpret it as an authenticated link or try another storage provider. If an app supports both modes, reserve a distinct managed route such as `/<product>/s/<id>`. Default Drive to restricted access. Keep Ark's current default as an explicit, read-only snapshot action.

## Drive as the test case

| Case                                   | Required behavior                                                                                                                                                                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner-only file                        | Deny by default. A guessed ID exposes no name, preview, owner or version history.                                                                                                                                                       |
| Share with a person                    | Bind the grant to the verified recipient. Switching accounts or forwarding the URL gives no additional access. Offer request access without exposing data.                                                                              |
| External guest                         | Verify the invited email using a short-lived challenge. Bind the resulting guest session to that invitation. Require renewed verification after expiry.                                                                                 |
| Team or organization                   | Resolve current membership within the resource's tenant. Re-evaluate on membership change. A tenant role alone never implies permission to every file.                                                                                  |
| Viewer, commenter, editor              | Authorize preview/read, commenting and content edits separately. Restrict downloads, export, re-sharing, deletion and grant management independently. An editor cannot promote themselves to owner.                                     |
| Owner or shared drive                  | Use an individual owner for personal content and an organization owner with delegated managers for shared drives. Audit transfer, offboarding and the last manager leaving.                                                             |
| Folder, nested folder, shortcut        | Inherit by default. A limited-access folder stops inherited grants at its boundary. Recalculate access on move. A shortcut never grants access to its target. Show direct and inherited access separately.                              |
| Multiple grants                        | Revoke one grant without losing another valid direct, group or inherited grant. Explain the remaining access path. Enforce tenant restrictions before combining grants.                                                                 |
| Anyone with a link                     | Forwardable by design. Permit only an explicit read-only snapshot or a separately managed guest link. A single recipient cannot be removed from a shared bearer link. Revoke it and issue a new one to the intended recipients.         |
| Live edits and versions                | Drive can serve a current revision after each access check. Ark publishes only when the owner updates. Bind comments and versions to the resource. Handle conflicting writes explicitly.                                                |
| Expiry, password, access limits        | Check on the server before returning any bytes or signed URLs. Throttle password attempts. Count redemptions atomically when enforcing limits. Browser-only restrictions do not provide enforcement.                                    |
| Change from public to restricted       | Revoke the public route, invalidate old access, create new restricted access and use fresh keys for future encrypted content. Never put a login screen in front of a still-readable public payload.                                     |
| Delete, trash, restore                 | Suspend access on trash. Recheck grants before restoration. Never revive a revoked link. Invalidate previews and cached download URLs on deletion.                                                                                      |
| Large files and offline copies         | Use private object storage with short-lived downloads or an authorized streaming endpoint. Recheck access on new range requests. Expire cached permissions. Previously saved bytes, screenshots and imported copies cannot be recalled. |
| Key missing, lost device, new platform | For Ark, retry Keychain sync or revoke the affected link. For managed encryption, enroll the new device through an approved recovery flow. Do not grant decryption merely on possession of a resource ID.                               |

## Service boundaries

- Keep vx-go as the common entry point and renderer. Use a shared authorization service for managed shares. Keep service credentials out of the viewer. Validate product, tenant, resource, membership, grant, expiry and action on every request including preview, export, download, mutation and re-share. Deny on lookup failure.
- Use Vezham ID for verified subjects. Existing tenant and membership tables can inform authorization. Add resource ownership, parent relationships, grants, invitations, link status, revisions and audit events behind a storage interface. Neon/Postgres is a candidate for that metadata. Generate IDs on the client or service without a database round trip.
- Keep file bytes in an appropriate private object store. Keep public Ark ciphertext on CloudKit. Use a different private data path for restricted resources. Never log fragments, complete shared URLs, authentication tokens or raw content keys.
- Apple owners use Keychain today. Browser readers on other platforms can use the full snapshot link. Native Android and Windows ownership needs an authorized publishing service. Local device key stores protect local copies only. Cross-platform encrypted collaboration requires reviewed recipient/device key distribution and recovery. A permission table alone cannot deliver end-to-end encryption.
- Decide the encryption model per product. Service-readable files can support server search, scanning and previews. For end-to-end encrypted content, use reviewed key-management protocols and client-side previews. Test device enrollment, revocation, rotation and recovery before making an encryption claim.

## Rollout checks

1. Keep the Ark path independent of the managed service. Exercise public create, anonymous read, wrong key, import, update, revoke, reissue, missing owner key and cleanup.
2. Prototype Drive with two tenants, two groups, invited and uninvited accounts, a guest, nested folders, a shortcut and a cross-folder move. Check every action through the service itself and the UI.
3. Recheck on Apple platforms, Android, Windows and signed-out browsers. Include account switch, offline use, expired sessions, simultaneous revocation and download, loss of a device, and restoring from trash. Verify audit entries omit secrets.

Reference behavior comes from [Google Drive permissions and inheritance](https://developers.google.com/workspace/drive/api/guides/manage-sharing), [shared drives](https://developers.google.com/workspace/drive/api/guides/about-shareddrives), [Google Drive visitor sharing](https://support.google.com/drive/answer/6033939?hl=en) and [OneDrive link scopes](https://learn.microsoft.com/en-gb/sharepoint/shareable-links-anyone-specific-people-organization).

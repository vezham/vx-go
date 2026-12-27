# Vezham Go

A lightweight web viewer generated with @vx-cli/react. Each link identifies the app by its slug. The first adapter is Ark.

## Local checks

Use pnpm nx run go:build and pnpm nx run go-e2e:e2e. The end-to-end suite intercepts CloudKit with synthetic CryptoKit output. No Apple credentials are needed for those checks.

## Live Development preview

1. In the Ark Development container, use a dedicated CloudKit **web API token**. Set Allowed Origins to `localhost:8080` with no scheme, path or trailing slash. Keep the restriction enabled.
2. In the local shell set `V_GO_CK_ENV=development` and supply `V_GO_ARK_CK_TOKEN` from local configuration. The web token becomes visible to the browser. Keep it out of Git. Never use a management token, signing key or iCloud session here.
3. Set `GO_TLS_CERT` and `GO_TLS_KEY` to the paths of a localhost TLS certificate and matching private key outside the repository. Use a certificate trusted by your test browser. These files are read by the preview server only.
4. Run `pnpm nx run go:preview --skipNxCache` and open `https://localhost:8080` with the path and fragment from a synthetic Development link. Use this exact HTTPS origin. Changing to HTTP, the loopback IP or another port can cause CloudKit to return 401. Restart the preview with a fresh build after changing the environment or web token.
5. In a signed-out browser verify initial content, copying the canonical link, JSON download, same-link updates, revocation and a fresh link after sharing again. Check import in Ark with the same CloudKit environment. The local viewer copies the canonical Ark link so Ark can import it. For local web checks replace only its origin with the HTTPS preview origin.
6. Revoke the test links and stop the preview. Clear the Development variables and rebuild without caching before using the output for other purposes.

The viewer retries a Development HTTPS lookup at most twice on HTTP 401. A persistent 401 indicates an access problem and is distinct from a revoked link. Check the environment, token and exact host and port. Do not relax record permissions to fix a token restriction.

## Integration contract

- Map each product slug to its own container, browser token and renderer in src/app/viewer.tsx. Validate the payload in a product adapter before displaying or exporting it. Ark’s adapter accepts version 1 Space links.
- Public links use `https://go.vezham.app/<product>/<id>#<key>`. Encode the 16 UUID bytes in network order as 22 unpadded Base64URL characters. Decode the ID to 32 lowercase hex digits before constructing `ark-<hex>` for both CloudKit lookup and AES-GCM authenticated data. Reject noncanonical IDs before a request. The key contains 43 unpadded Base64URL characters and stays in the fragment. The owner keeps a separate copy in Apple Keychain. The fragment is a bearer key. It must never enter logs, tracking, unfurl metadata or network requests. Only the record name goes in the CloudKit lookup body. Go has no publishing or write endpoint.
- The shared Swift package VxShare publishes an AES-GCM box to VxSnapshot.payload. The record name is authenticated as UTF-8. Use Web Crypto on HTTPS or localhost. Never add third-party scripts to the viewer.
- Serve static assets directly. Rewrite deep links to the SPA shell while preserving the path. Disable indexing, referrers and access logging of link paths. Disallow framing and restrict outbound connections to Apple CloudKit and the viewer itself. Never cache lookup responses.
- Production requires separate authorization, schema review, a production web token scoped to the viewer and a build with V_GO_CK_ENV=production. Confirm live lookup on the intended origin before distributing links. Missing configuration fails closed.

See [Sharing across Vezham apps](SHARING.md) for the Drive permission model and cross-platform proposal.

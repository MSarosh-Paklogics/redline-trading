# Auth-only harness: browser evidence (2026-12-07)

Sanitized output of the scripts in this folder against the approved synthetic backend (disposable Postgres/Redis, one
run per script group, per-run self-signed certificate pinned by SPKI). Cookies appear only as aliases (`R#`);
no cookie value, token, password or challenge is printed. Emails are synthetic (`uN@redline.test`).
`INJECTED` marks a controlled browser fault (CDP Fetch answer/fail/hold, or a page script dropping/delaying a
broadcast, hiding Web Locks/BroadcastChannel, or skewing the clock). Everything not marked INJECTED was answered by
the real synthetic backend. Reproduce with README.md. This is the auth-only harness, not full-application integration.

Totals: matrix.mjs 41/41, faults.mjs 50/50, origins.mjs 10/10, refresh-trace.mjs (real 10-minute expiry) 36/36.

## refresh-trace.mjs (real expiry; the quick mode uses an injected clock skew instead)

```
--- P2 concurrent restore, broadcasts working (sanitized chronology; R# = cookie alias, never a value) ---
+     0ms  C   lock-request     id=1
+     4ms  C   lock-granted     id=1
+     7ms  C   net-send         what=POST /refresh
+    13ms  C   net-cookie-sent  cookie=R1
+    17ms  B   lock-request     id=1
+    44ms  C   net-set-cookie   cookie=R2
+    45ms  C   net-resp         status=200
+    46ms  B   lock-granted     id=1
+    46ms  C   bc-send          type=token mode=ok
+    46ms  C   lock-released    id=1
+    47ms  C   net-send         what=GET /me
+    49ms  B   net-send         what=POST /refresh
+    49ms  B   bc-recv          type=token mode=ok
+    52ms  C   net-cookie-sent  cookie=R2
+    56ms  B   net-cookie-sent  cookie=R2
+    61ms  C   net-resp         status=200
+    88ms  B   net-set-cookie   cookie=R3
+    90ms  B   net-resp         status=200
+    90ms  B   bc-send          type=token mode=ok
+    90ms  B   lock-released    id=1
+    91ms  B   net-send         what=GET /me
+    91ms  C   bc-recv          type=token mode=ok
+    94ms  B   net-cookie-sent  cookie=R3
+   102ms  B   net-resp         status=200
PASS [refresh] P2: Web Lock holds never overlap across tabs (2 holds)
PASS [refresh] P2: each refresh is transmitted only after the previous one completed (2 refreshes) — C:R1->R2 B:R2->R3
PASS [refresh] P2: no refresh cookie sent twice
PASS [refresh] P2: every refresh sent the cookie issued by the previous one (rotation chain)
PASS [refresh] P2: all refreshes answered 200, no 401/403/409/429 — 200,200
PASS [refresh] P2: bounded (<= number of tabs) — 2 <= 2
PASS [refresh] P2: same session id and same sign-in generation in both tabs (no revocation, no stale restore)

--- P3 concurrent restore, broadcasts dropped (INJECTED) (sanitized chronology; R# = cookie alias, never a value) ---
+     0ms  E   lock-request     id=1
+     1ms  E   lock-granted     id=1
+     3ms  E   net-send         what=POST /refresh
+     7ms  E   net-cookie-sent  cookie=R3
+    24ms  D   lock-request     id=1
+    33ms  E   net-set-cookie   cookie=R4
+    34ms  D   lock-granted     id=1
+    34ms  E   net-resp         status=200
+    34ms  E   bc-send          type=token mode=drop
+    34ms  E   lock-released    id=1
+    35ms  E   net-send         what=GET /me
+    38ms  D   net-send         what=POST /refresh
+    41ms  D   net-cookie-sent  cookie=R4
+    41ms  E   net-cookie-sent  cookie=R4
+    53ms  E   net-resp         status=200
+    93ms  D   net-set-cookie   cookie=R5
+    93ms  D   bc-send          type=token mode=drop
+    93ms  D   lock-released    id=1
+    95ms  D   net-resp         status=200
+    97ms  D   net-send         what=GET /me
+   105ms  D   net-cookie-sent  cookie=R5
+   117ms  D   net-resp         status=200
PASS [refresh] P3 (broadcast dropped): Web Lock holds never overlap across tabs (2 holds)
PASS [refresh] P3 (broadcast dropped): each refresh is transmitted only after the previous one completed (2 refreshes) — E:R3->R4 D:R4->R5
PASS [refresh] P3 (broadcast dropped): no refresh cookie sent twice
PASS [refresh] P3 (broadcast dropped): every refresh sent the cookie issued by the previous one (rotation chain)
PASS [refresh] P3 (broadcast dropped): all refreshes answered 200, no 401/403/409/429 — 200,200
PASS [refresh] P3 (broadcast dropped): bounded (<= number of tabs) — 2 <= 2
PASS [refresh] P3: without broadcasts each tab did its own sequential refresh (2 refreshes, both 200)
PASS [refresh] P3: same session id and generation

waiting 612 s for the 10 minute access tokens to expire…

--- P4a access token expired in two tabs, both read at once, broadcasts working (real expiry) (sanitized chronology; R# = cookie alias, never a value) ---
+     0ms  C   lock-request     id=2
+     1ms  B   lock-request     id=2
+     2ms  C   lock-granted     id=2
+     5ms  C   net-send         what=POST /refresh
+    23ms  C   net-cookie-sent  cookie=R5
+   102ms  C   net-set-cookie   cookie=R6
+   103ms  B   lock-granted     id=2
+   103ms  C   net-resp         status=200
+   103ms  C   bc-send          type=token mode=ok
+   103ms  C   lock-released    id=2
+   104ms  B   net-send         what=POST /refresh
+   104ms  B   bc-recv          type=token mode=ok
+   105ms  C   net-send         what=GET /me
+   112ms  B   net-cookie-sent  cookie=R6
+   116ms  C   net-cookie-sent  cookie=R6
+   147ms  B   net-set-cookie   cookie=R7
+   148ms  B   net-resp         status=200
+   148ms  B   net-send         what=GET /me
+   148ms  B   bc-send          type=token mode=ok
+   148ms  B   lock-released    id=2
+   148ms  C   bc-recv          type=token mode=ok
+   150ms  C   net-resp         status=200
+   153ms  B   net-cookie-sent  cookie=R7
+   160ms  B   net-resp         status=200
PASS [refresh] P4a: Web Lock holds never overlap across tabs (2 holds)
PASS [refresh] P4a: each refresh is transmitted only after the previous one completed (2 refreshes) — C:R5->R6 B:R6->R7
PASS [refresh] P4a: no refresh cookie sent twice
PASS [refresh] P4a: every refresh sent the cookie issued by the previous one (rotation chain)
PASS [refresh] P4a: all refreshes answered 200, no 401/403/409/429 — 200,200
PASS [refresh] P4a: bounded (<= number of tabs) — 2 <= 2
PASS [refresh] P4a: both protected reads succeeded
PASS [refresh] P4a: still the same session and generation after refresh
PASS [refresh] P4a: bearer sent only to /auth/me

--- P4b access token expired in two tabs, both read at once, broadcasts dropped (INJECTED) (real expiry) (sanitized chronology; R# = cookie alias, never a value) ---
+     0ms  E   lock-request     id=2
+     1ms  E   lock-granted     id=2
+     4ms  D   lock-request     id=2
+     8ms  E   net-send         what=POST /refresh
+    15ms  E   net-cookie-sent  cookie=R7
+    68ms  E   net-set-cookie   cookie=R8
+    69ms  E   bc-send          type=token mode=drop
+    69ms  E   lock-released    id=2
+    70ms  D   lock-granted     id=2
+    70ms  E   net-resp         status=200
+    74ms  D   net-send         what=POST /refresh
+    76ms  E   net-send         what=GET /me
+    83ms  D   net-cookie-sent  cookie=R8
+    83ms  E   net-cookie-sent  cookie=R8
+    94ms  E   net-resp         status=200
+   115ms  D   bc-send          type=token mode=drop
+   115ms  D   lock-released    id=2
+   120ms  D   net-set-cookie   cookie=R9
+   120ms  D   net-resp         status=200
+   122ms  D   net-send         what=GET /me
+   125ms  D   net-cookie-sent  cookie=R9
+   136ms  D   net-resp         status=200
PASS [refresh] P4b: Web Lock holds never overlap across tabs (2 holds)
PASS [refresh] P4b: each refresh is transmitted only after the previous one completed (2 refreshes) — E:R7->R8 D:R8->R9
PASS [refresh] P4b: no refresh cookie sent twice
PASS [refresh] P4b: every refresh sent the cookie issued by the previous one (rotation chain)
PASS [refresh] P4b: all refreshes answered 200, no 401/403/409/429 — 200,200
PASS [refresh] P4b: bounded (<= number of tabs) — 2 <= 2
PASS [refresh] P4b: both protected reads succeeded
PASS [refresh] P4b: still the same session and generation after refresh
PASS [refresh] P4b: bearer sent only to /auth/me
PASS [isolation] every request went to the app or the Redline API origin only
PASS [isolation] no WebSocket and no event stream was opened by any tab (built harness has no dev client) — [0,0,0,0,0]
PASS [security] no JS-readable cookie; only the non-secret coordination key in localStorage; no JWT-shaped value anywhere
RESULTS 0 failed of 36
```

## matrix.mjs (real backend, no injection)

```
PASS [routes] unauthenticated /settings never rendered protected content (no flash)
PASS [routes] redirected to /login
PASS [auth] invalid credentials rejected with message, still on login — Sign-in refused. Check your details.
PASS [auth] failed login triggered no refresh call
PASS [auth] login request went only to the Redline API origin
PASS [auth] successful login lands on the intended route /settings
PASS [identity] verified customer identity shown (email, CUSTOMER) — u1@redline.test · CUSTOMER · <id>
PASS [security] no JS-readable cookie
PASS [security] only non-secret coordination key in localStorage, sessionStorage empty, no IndexedDB — ["redline-auth-meta"]
PASS [security] no JWT-shaped value in any storage
PASS [security] refresh cookie: HttpOnly, Secure, SameSite=Strict, host api.redline.test, name __Secure-redline_refresh — path=/api/v1/auth session=false expiresInDays=7
PASS [security] bearer sent only on /auth/me to the API origin; POSTs carry X-Redline-CSRF: 1
PASS [security] no email/token in any request URL
PASS [session] reload restores the session (refresh then /me) — refresh calls=1
PASS [routes] no login form and no empty protected content during restore
PASS [session] cookie rotated by restore
PASS [security] no JWT in storage after reload
PASS [cross-tab] two tabs restoring at once: both signed in, no spent-cookie replay (refresh calls=2, statuses=200,200)
PASS [cross-tab] logout in tab B signs out tab C
PASS [session] logout cleared shared state and refresh cookie
PASS [session] identity cleared on screen after logout
PASS [session] logout used the contract endpoint with CSRF header
PASS [routes] after logout protected route redirects to login
PASS [cross-tab] logout-all in B signs out tab C
PASS [session] logout-all issued exactly once (mutation not replayed)
PASS [session] second session created through the API
PASS [session] logout-all from another client accepted — 204
PASS [session] revoked session is rejected: tab ends at login after one 401 + one refresh attempt — me=1 refresh=1 statuses=200,200,204,200,200,204,200,200,200,200,401,401
PASS [cross-tab] revocation also ended tab C
PASS [cross-tab] account switch: tab C follows to bob and never shows alice after bob appears — final=u14@redline.test
PASS [cross-tab] tab C identity block is bob's, not alice's
PASS [mfa] MFA-required: challenge screen, no session granted
PASS [mfa] challenge token not persisted
PASS [mfa] protected route inaccessible with only a challenge
PASS [mfa] invalid MFA code rejected, not signed in — That sign-in step expired or was refused. Start again.
PASS [mfa] valid MFA code signs in and shows carol — /overview
PASS [mfa] one /mfa/verify request per submission (no duplicates) — verify requests=2
PASS [mfa] cancel clears the challenge (UI)
PASS [isolation] every request went to the app or the Redline API origin only
PASS [isolation] no WebSocket and no event stream (built harness has no dev client)
PASS [isolation] no market/engine/frye/render module or URL requested
RESULTS 0 failed of 41
```

## faults.mjs

```
=== http ===
PASS [http-403] INJECTED 403 on /me: message shown, no refresh, one request, session kept — me=1 refresh=0
PASS [http-403] recovery: next read succeeds on the REAL backend with no refresh
PASS [http-503] INJECTED persistent 503 on /me: one request only (no retry loop), no refresh, still signed in — me=1
PASS [http-503] recovery after the outage: read succeeds
PASS [replay] INJECTED 503 on logout-all: the POST was sent exactly once, never replayed — posts=1
PASS [replay] unconfirmed logout-all: browser session ended locally, user told it was not confirmed — Signed out in this browser, but the server did not confirm it. Sign in and use sign out everywhere if this matters.

=== redirect ===
PASS [redirect] INJECTED 302 to another origin on GET /me: not followed, read fails, no request left the two origins — me=1 refresh=0
PASS [redirect] INJECTED 307 to another origin on POST logout: not followed or re-sent; local sign-out still happened
PASS [redirect] INJECTED redirect on refresh: not followed, fails closed to login, one refresh attempt, nothing sent to the other origin

=== identity ===
PASS [identity] INJECTED 503 on /me during restore: protected content not shown, retry offered
PASS [identity] the failed identity load did not log out or loop (1 refresh, 1 /me so far)
PASS [identity] Try again recovers on the REAL backend without another refresh

=== refresh ===
PASS [http-503] INJECTED 503 on refresh: exactly one attempt (no loop), signed out, "no confirmed result" shown — refresh=1
PASS [http-403] INJECTED 403 on refresh: one attempt, signed out as refused ("session ended"), no loop — refresh=1

=== closed ===
PASS [closed] refresh reached the REAL backend and its answer is withheld (INJECTED hold) — held=1
PASS [closed] shared state carries the non-secret "pending" marker while the refresh is in flight
PASS [closed] new tab finds the dead refresh: fails closed to login, "no confirmed result", 0 refresh calls (the spent cookie is not replayed)
PASS [closed] the other open tab followed to login
PASS [closed] Web Lock was released when the tab closed (the new tab acquired it)

=== late ===
PASS [late] late REAL /me answer after sign-out is discarded: still on the login screen, no identity shown
PASS [late] and nothing was re-requested because of it
PASS [lock] while A holds the lock for a refresh, B's sign-out request is NOT sent

--- lock: refresh held in A while B signs out (sanitized; hold = INJECTED) ---
+     0ms  A   lock-request     id=1
+     0ms  A   lock-granted     id=1
+     2ms  A   net-send         what=POST /refresh
+     9ms  A   net-cookie-sent  cookie=R14
+    54ms  A   net-set-cookie   cookie=R15
+    55ms  A   fault            stage=Response what=hold response url=<api>/api/v1/auth/refresh
+    96ms  B   lock-request     id=2
+  1598ms  A   fault-release    re=/auth\/refresh/
+  1600ms  A   net-resp         status=200
+  1600ms  A   lock-released    id=1
+  1600ms  B   lock-granted     id=2
+  1601ms  A   net-send         what=GET /me
+  1613ms  B   net-send         what=POST /logout
+  1624ms  B   net-cookie-sent  cookie=R15
+  1631ms  A   net-cookie-sent  cookie=R15
+  1646ms  A   net-resp         status=200
+  1654ms  B   net-set-cookie   cookie=R12
+  1654ms  B   net-resp         status=204
+  1654ms  B   lock-released    id=2
PASS [lock] B's sign-out was transmitted only after A's refresh completed (lock order)
PASS [lock] both tabs end signed out; shared state ended
PASS [lock] A did not stay authenticated on the stale refresh result

=== bc ===
PASS [bc-drop] broadcasts DROPPED in tab B: sign-out in A still reaches B through the storage event
PASS [bc-drop-nostorage] no broadcast AND no storage event (INJECTED worst case): B is not told, it still displays the old identity until it acts
PASS [bc-drop-nostorage] on its next action B checks shared state first: goes to login with 0 /me and 0 refresh requests — me=0 refresh=0
PASS [bc-delay] broadcasts DELAYED 4 s at B (token message sent before the sign-out): B ends at login once they arrive
PASS [bc-delay] the late token message was not adopted: B never shows an authenticated state again after reaching login, and made 0 /me and 0 refresh requests

=== unsupported ===
PASS [unsupported] INJECTED no Web Locks: login screen says sign-in is unavailable, submit disabled, protected route redirected, 0 auth requests — auth requests=0
PASS [unsupported] INJECTED no BroadcastChannel: login screen says sign-in is unavailable, submit disabled, protected route redirected, 0 auth requests — auth requests=0
PASS [unsupported] nothing left the app origin

=== route ===
PASS [route] unauthenticated /settings: after sign-in returns to /settings
PASS [route] intended route "/account" -> /account — /account
PASS [route] intended route "/settings" -> /settings — /settings
PASS [route] intended route "//evil.example/x" -> /overview — /overview
PASS [route] intended route "https://evil.example/x" -> /overview — /overview
PASS [route] intended route "javascript:alert(1)" -> /overview — /overview
PASS [route] intended route "/\\evil.example" -> /overview — /overview
PASS [route] intended route "/login" -> /overview — /overview
PASS [route] intended route "/overview?next=//evil.example" -> /overview — /overview
PASS [route] intended route {"x":1} -> /overview — /overview
PASS [route] intended route undefined -> /overview — /overview
PASS [route] no request to any other origin while testing

=== mfa ===
PASS [mfa] Cancel returns to the credential form and discards the challenge (no verify request, nothing stored, no cookie)
PASS [mfa] no session was ever granted by the challenge alone: protected route still redirects

=== replay ===
PASS [replay] INJECTED connection failure on POST login: exactly one request, error shown, not retried — posts=1
PASS [replay] INJECTED 503 on POST login: exactly one request, not retried
PASS [replay] INJECTED failure on POST logout: sent once, never replayed; user told it was not confirmed
RESULTS 0 failed of 50
```

## origins.mjs (harness rebuilt per configured origin)

```
PASS [origin] exact printed origin (control): accepted, sign-in available, login request goes to the Redline API origin only
PASS [origin] plain http scheme [http://api.redline.test:40139]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] port differs from the app origin [https://api.redline.test:40140]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] foreign host [https://evil.example]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] foreign host on the same port [https://evil.example:40139]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] path appended [https://api.redline.test:40139/api]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] userinfo in the origin [https://user:pw@api.redline.test:40139]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] trailing slash [https://api.redline.test:40139/]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] lookalike subdomain [https://api.redline.test.evil.example:40139]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] unset [(empty)]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
RESULTS 0 failed of 10
```

## gaps.mjs (targeted follow-up: three cases that were fake-tested only)

Totals: 12/12. Fakes: `web/tests/auth.test.ts` now 18/18 (3 added).

```
PASS [login-late] login reached the REAL backend and its answer is withheld (INJECTED hold)
PASS [login-late] B's sign-out request is not sent while the login holds the Web Lock
PASS [login-late] after the login completes both tabs show the NEW account (user2); B's stale sign-out did not end it
PASS [login-late] B sent no logout request at all (it never signs out an account it is not showing)
PASS [login-late] user1 is not shown anywhere any more

--- login-late chronology (sanitized) ---
+     0ms  A   lock-request     id=1
+     9ms  A   lock-granted     id=1
+    10ms  A   lock-request     id=2
+    17ms  A   net-send         what=POST /login
+   309ms  A   fault            stage=Response what=hold response url=<api>/api/v1/auth/login
+   502ms  B   lock-request     id=2
+  2004ms  A   fault-release    re=/auth\/login$/
+  2005ms  A   net-resp         status=200
+  2006ms  A   lock-released    id=1
+  2009ms  A   net-send         what=GET /me
+  2009ms  A   lock-granted     id=2
+  2010ms  A   lock-released    id=2
+  2010ms  B   lock-granted     id=2
+  2010ms  B   lock-request     id=3
+  2011ms  A   net-send         what=GET /me
+  2011ms  B   lock-released    id=2
+  2012ms  B   lock-granted     id=3
+  2015ms  B   net-send         what=POST /refresh
+  2027ms  A   net-resp         status=200
+  2052ms  A   net-resp         status=200
+  2117ms  B   net-resp         status=200
+  2117ms  B   lock-released    id=3
+  2118ms  B   net-send         what=GET /me
+  2132ms  B   net-resp         status=200
PASS [logoutall-lost] request reached the backend, answer lost: POST sent exactly once, never replayed
PASS [logoutall-lost] tab is signed out locally, shared state ended, user told the server did not confirm
PASS [logoutall-lost] the backend DID commit it: the old refresh cookie is now refused (401) when presented directly by the test — status=401
PASS [logoutall-lost] a new tab sends 0 refresh requests and shows login (the revoked cookie is never presented by the app)
PASS [wrong-account] a refresh answer naming another account ends the session: login shown, "session ended"
PASS [wrong-account] the other account was never displayed and its token was never used (0 /me requests, 1 refresh)
PASS [isolation] no request left the app or the Redline API origin; no WebSocket
RESULTS 0 failed of 12
```

## races.mjs (R10/R11 corrections, 2026-12-07)

Totals: 15/15. Fakes: `auth.test.ts` 30/30 and `auth-race.test.ts` 1/1 (31 in total). Regression after the correction: `refresh-trace.mjs --quick` RESULTS 0 failed of 36; `faults.mjs --only=late,closed,bc,http` RESULTS 0 failed of 22.
Note: R10 cannot force which of the broadcast or the lock grant reaches the second tab first; the fake tests force both orders.

```
PASS [R10] run 1: login in flight (REAL backend, answer held: INJECTED); B's Sign out for user1 is queued and sends nothing
PASS [R10] run 1: after the login completes both tabs show the replacement account and stay signed in
PASS [R10] run 1: the stale logout sent ZERO requests against the replacement session
PASS [R10] run 1: the original account is not shown anywhere
PASS [R10] run 2: login in flight (REAL backend, answer held: INJECTED); B's Sign out everywhere for user1 is queued and sends nothing
PASS [R10] run 2: after the login completes both tabs show the replacement account and stay signed in
PASS [R10] run 2: the stale logout-all sent ZERO requests against the replacement session
PASS [R10] run 2: the original account is not shown anywhere
PASS [R11] A: first read answered 401 (INJECTED), A refreshed on the REAL backend, its second read is held
PASS [R11] B: refresh in flight and holding the Web Lock (shared state marked pending)
PASS [R11] A's invalidation waits for B's refresh (still pending, not written around it)
PASS [R11] both tabs end at login (no deadlock) and the shared state stays ended after B's late refresh answer
PASS [R11] B never displayed the identity of the invalidated session
PASS [R11] no refresh after the invalidation, every refresh answered 200 (no spent cookie replayed)
--- R11 chronology (sanitized; holds are INJECTED) ---
+     0ms  A   net-send         what=GET /me
+     5ms  A   fault            stage=Request what=answer 401 url=<api>/api/v1/auth/me
+     7ms  A   net-resp         status=401
+     8ms  A   lock-request     id=2
+     8ms  A   lock-granted     id=2
+     9ms  A   net-send         what=POST /refresh
+    51ms  A   net-set-cookie   cookie=R7
+    53ms  A   net-resp         status=200
+    53ms  A   lock-released    id=2
+    54ms  A   net-send         what=GET /me
+    58ms  A   fault            stage=Request what=answer 401 url=<api>/api/v1/auth/me
+   111ms  B   lock-request     id=1
+   112ms  B   lock-granted     id=1
+   113ms  B   net-send         what=POST /refresh
+   156ms  B   net-set-cookie   cookie=R8
+   156ms  B   fault            stage=Response what=hold response url=<api>/api/v1/auth/refresh
+   161ms  A   fault-release    re=/auth\/me(\?|$)/
+   162ms  A   net-resp         status=401
+   162ms  A   lock-request     id=3
+  1369ms  B   fault-release    re=/auth\/refresh/
+  1375ms  A   lock-granted     id=3
+  1375ms  B   lock-released    id=1
+  1378ms  B   net-resp         status=200
+  1379ms  A   lock-released    id=3
+  1385ms  B   net-send         what=GET /me
+  1429ms  B   net-resp         status=200
PASS [isolation] no request left the app or the Redline API origin; no WebSocket
RESULTS 0 failed of 15
```

## races.mjs --r13 (R13 correction; REAL backend, INJECTED 503 on the identity read, hidden broadcasts and storage events in tab A)

```
PASS [R13] A: identity load failed (503 INJECTED), retry offered, token still held in memory
PASS [R13] explicit retry shows the replacement account (REAL backend)
PASS [R13] the previous customer was never displayed after the retry
PASS [R13] the old token was not reused: the retry took a refresh with the current cookie (1 refresh, 200)
PASS [isolation] no request left the app or the Redline API origin; no WebSocket
RESULTS 0 failed of 5
```
Same case against the previous source: the replacement-account step failed (1 of 5). Fake tests: `auth-restore.test.ts` 7/7 (5 fail on the previous source).

## app.mjs: real application, real synthetic backend (FE-AUTH-01-INT, 2026-12-08)

No fault injection. Market requests are ATTEMPTED by the real shell and refused by Chrome (resolver rules, CSP); none was answered.

```
PASS [public] landing page is public: no login redirect, no authentication request
PASS [guard] protected route without a session redirects to /login
PASS [guard] no application shell content was ever rendered while signed out (no flash)
PASS [guard] unknown route shows the not-found page, no shell, no identity
PASS [login] sign-in returns to the intended route (/settings)
PASS [identity] sidebar shows the verified account email, not a local preference name — u1@redline.test
PASS [identity] both avatars show the initial of the verified account — U,U
PASS [account] Account entry opens /account with the verified email
PASS [logout] sidebar Sign out: one logout request, login shown, shared state ended
PASS [logout] after sign out the account email is not shown on the login screen
PASS [logout] back to a protected route after sign out: redirected, not restored
PASS [restore] reload restores the session and the identity
PASS [restore] no login form flashed during restoration
PASS [cross-tab] signing out in one tab shows login in the other
PASS [switch] other account signs in: both tabs show the new account
PASS [switch] the previous account was never displayed again in either tab
PASS [logout-all] Sign out everywhere: both tabs at login
PASS [mfa] MFA account: challenge shown, no shell yet
PASS [mfa] valid code: signed in, returned to the intended route (/chart), verified identity shown
INFO market destinations ATTEMPTED by the real app and refused by the browser: 544 requests to frye-market-backend-1.onrender.com
PASS [isolation] no foreign request received any answer (all refused by resolver rules / CSP) — 0
PASS [isolation] no Redline credential (bearer, CSRF header) on any request outside the Redline API origin
PASS [isolation] bearer sent only to the Redline account API — <api>/api/v1/auth/me <api>/api/v1/auth/logout <api>/api/v1/auth/logout-all
PASS [isolation] no WebSocket or event stream opened by any tab — [0,0]
INFO localStorage keys: redline-web-chart-v1, redline-auth-meta
PASS [security] no token or JWT-shaped value in any storage, no readable cookie, exactly one auth key (the non-secret coordination marker)
RESULTS 0 failed of 24
```

## b3.mjs: customer onboarding and account management through the REAL app (FE-AUTH-01-B3, 2026-12-08)

Real React app (`vite.synthetic-app.config.ts`), real synthetic backend with its operator console (`fixtures-b3.mjs`), no fault injection except where a line says INJECTED. Two phases, each on a fresh backend, because the backend allows 5 sign-ins per email and 20 per address per 15 minutes. Setup customers other than `bob` are created through the real invitation endpoint. Operator tokens, TOTP secrets, recovery codes and passwords stay in memory and are scanned for in every browser storage area at the end of each phase.

```
# PHASE=1
PASS [onboard] login links to invitation and forgot-password; no public sign-up wording
PASS [onboard] synthetic operator issued an invitation; the one-time captured token was retrieved
PASS [onboard] a short password is refused locally, no request sent
PASS [onboard] a mismatched confirmation is refused locally, no request sent
PASS [onboard] REAL: valid invitation creates the account (201); a double submit sent exactly one request — 201
PASS [onboard] REAL: acceptance starts no session (no cookie, no shared state, no login/refresh/me call)
PASS [onboard] the invitation token was never in the URL
PASS [onboard] REAL REPLAY: the used invitation is rejected (400)
PASS [onboard] the form recovers after a failure (submit usable again)
PASS [onboard] REAL: an invalid invitation token is rejected (400) — 201,400
PASS [forgot] registered and unregistered addresses get the identical, non-enumerating message
PASS [forgot] REAL: the backend answered 202; the double submit sent one request — 202,202
PASS [forgot] an invalid email is stopped by form validation, no request
PASS [login] REAL: the invited customer signs in; the protected application opens at the intended route
PASS [profile] Account shows the verified email and an empty display name
PASS [profile] REAL: display name saved by PATCH /users/me/profile and shown after reload
PASS [prefs] an invalid time zone is refused locally (the server stays the final authority)
PASS [prefs] REAL: theme and time zone saved by PATCH /users/me/preferences and shown after reload — {"theme":"dark","zone":"Europe/London"}
PASS [prefs] account preferences wrote no local trading storage (only the auth coordination marker) — redline-auth-meta
PASS [sessions] REAL: both sessions are listed; exactly one is marked as this device
PASS [sessions] a session without a label is shown as unnamed, nothing is fabricated
PASS [sessions] REAL: confirming sends one DELETE (204), refreshes the list and the session disappears
PASS [sessions] REAL: the backend refuses the revoked session (cannot be refreshed or used) — 401
PASS [sessions] the current session was not ended by revoking the other one
PASS [password] REAL: a wrong current password is a form error (403); no refresh, no logout, session intact
PASS [password] a short new password is refused locally, no request
PASS [password] REAL: a confirmed change (204) ends the session, shows the notice at sign-in, one request
PASS [password] REAL: the old password is rejected
PASS [password] REAL: the new password signs in
PASS [isolation] REAL: after switching account the previous customer's profile is never shown or cached
PASS [suspended] REAL: a suspended customer cannot sign in and gets no session
PASS [unavailable] INJECTED: a 503 on the profile read is shown with Retry-After, with no refresh caused by it (only the page-load restoration refresh) and no sign-out — refresh=1 text=REDLINE TRADING Personal workspace ES · Frye engines Jump to a market Ctrl K MARKET WORKSPACE 01 Command center Chart terminal Market X-Ray Sector rotation INTE
PASS [unavailable] INJECTED then REAL: Retry after the fault is lifted loads the profile
PASS [unavailable] INJECTED: a profile write with no answer is reported as unconfirmed and sent once (never replayed)
PASS [storage] no secret handled in this run (tokens, passwords, TOTP secrets, recovery codes) is in any cookie, localStorage, sessionStorage or IndexedDB
PASS [network] containment: attempted=120 blocked=120 succeeded=0 credentialed=0 websockets=0 (parsed origins: https://frye-market-backend-1.onrender.com)
RESULTS 0 failed of 36

# PHASE=2
PASS [mfa] the screen explains that confirming ends every session before anything starts
PASS [mfa] REAL: a wrong password at enrollment start is a form error (403); the session is kept
PASS [mfa] REAL: enrollment shows a manual setup key (no QR service, no external request)
PASS [mfa] REAL: cancelling with the wrong password is refused (400); the session stays active and nothing is signed out
PASS [mfa] REAL: cancelling a first enrollment with the password (204) ends every session; the secret is discarded
PASS [mfa] REAL: after cancel there is no factor: sign-in is a plain session again (no second step)
PASS [mfa] a new enrollment issues a different secret
PASS [mfa] REAL: a wrong authenticator code is rejected and the enrollment stays open
PASS [mfa] REAL: confirmation shows 10 recovery codes once and ends every session
PASS [mfa] recovery codes and setup key are in no cookie/localStorage/sessionStorage/IndexedDB while displayed
PASS [mfa] the continue link stays inert until the codes are acknowledged
PASS [mfa] after leaving, codes and key are gone from the page
PASS [mfa] REAL: with a factor, login returns only a challenge: no session marker, no cookie set, no refresh, no protected access
PASS [mfa] REAL: the newly configured authenticator completes sign-in
PASS [password] REAL: with a factor active, a change without the authenticator code is refused (403), session intact
PASS [password] REAL: with the code the change succeeds (204) and this tab signs out
PASS [crosstab] REAL: the other tab followed the sign-out (sign-in shown, no protected content)
PASS [recovery] REAL: an invalid recovery code is rejected (400); nothing is signed in
PASS [recovery] REAL: a valid recovery code gives ONLY replacement enrollment: no session marker, protected routes closed in another tab
PASS [recovery] REAL: the restricted proof starts a replacement enrollment with a new secret
PASS [recovery] cancel is not offered for a replacement (a confirmed factor is never removed)
PASS [recovery] REAL: replacement confirmed: 10 new recovery codes, none equal to the old set
PASS [recovery] REAL REPLAY: the spent recovery code cannot be used again
PASS [recovery] REAL: the replacement authenticator signs in
PASS [reset] REAL: the forgot request produced a captured reset token for the registered address
PASS [reset] REAL: reset returns 204 once (double submit) and signs nobody in
PASS [reset] REAL: the reset ended the session open in the other tab (every session revoked)
PASS [reset] REAL REPLAY: the used reset token is rejected by the backend (400) — 400
PASS [reset] REAL REPLAY: the used reset token is rejected in the UI (400)
PASS [reset] REAL: the old password is rejected
PASS [reset] REAL: the new password signs in
PASS [storage] no secret handled in this run (tokens, passwords, TOTP secrets, recovery codes) is in any cookie, localStorage, sessionStorage or IndexedDB
PASS [network] containment: attempted=216 blocked=216 succeeded=0 credentialed=0 websockets=0 (parsed origins: https://frye-market-backend-1.onrender.com)
RESULTS 0 failed of 33
```

Not executed: invitation expiry and reset-token expiry (backend TTLs are days and 10 minutes, no operator control to age them; expired and invalid share `INVALID_OR_EXPIRED_TOKEN`), enrollment expiry (10 minutes; the 600 s client timer is untested in a browser), the previous authenticator being refused after a recovery replacement (backend behaviour, needs a sixth sign-in on one email), current-session revocation through `DELETE /auth/sessions/{id}` (the UI offers Sign out instead). Reset and invitation tokens were pasted, never put in a URL.

## b3.mjs R14/R15 corrections (2026-12-09)

```
# PHASE=3 (INJECTED where the line says so)
PASS [R14] INJECTED: a stale profile form sends no PATCH (the tab then follows the signed-in customer)
PASS [R14] INJECTED: a stale preferences form sends no PATCH
PASS [R14] INJECTED: a stale password change sends no request
PASS [R14] no account write (profile, preferences, sessions, password, MFA) left any stale tab
PASS [R14] REAL: the replacement customer's profile, preferences and session are untouched
PASS [R15] REAL: a first enrollment ends the session in the other tab at once (the backend refuses its tokens)
PASS [R15] REAL: direct navigation to a protected route during the pending enrollment cannot reach the shell
PASS [R15] REAL: after an unrelated account switch the previous customer's setup key and challenge are gone from the page
PASS [R15] REAL: the replacement customer's session was not ended by that page
PASS [R15] REAL: cookie operations are serialized: another customer's sign-in waits for the held confirm (no interleaving)
PASS [R15] INJECTED hold then REAL: the delayed confirm completed (200) and the replacement customer then signed in normally, untouched by it
PASS [R15] REAL: a different customer signing in discards the pending recovery proof screen
PASS [R15] REAL: the replacement customer's session is untouched
PASS [recovery] REAL: after replacement the previous authenticator's code is refused
PASS [recovery] REAL: the replacement authenticator signs in
PASS [storage] no secret handled in this run (tokens, passwords, TOTP secrets, recovery codes) is in any cookie, localStorage, sessionStorage or IndexedDB
PASS [network] containment: attempted=79 blocked=79 succeeded=0 credentialed=0 websockets=0 (parsed origins: https://frye-market-backend-1.onrender.com)
RESULTS 0 failed of 18

# PHASE=4 (real 603 s wait)
PASS [expiry] REAL: after 600 s the page discards the setup key and says the setup expired
PASS [expiry] REAL: after the 600 s expiry the pending first enrollment no longer blocks sign-in (it did before: 401 in the earlier probe) — 200
PASS [storage] no secret handled in this run (tokens, passwords, TOTP secrets, recovery codes) is in any cookie, localStorage, sessionStorage or IndexedDB
PASS [network] containment: attempted=37 blocked=37 succeeded=0 credentialed=0 websockets=0 (parsed origins: https://frye-market-backend-1.onrender.com)
RESULTS 0 failed of 4

# origins.mjs
PASS [origin] exact printed origin (control): accepted, sign-in available, login request goes to the Redline API origin only
PASS [origin] plain http scheme [http://api.redline.test:44559]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] port differs from the app origin [https://api.redline.test:44560]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] foreign host [https://evil.example]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] foreign host on the same port [https://evil.example:44559]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] path appended [https://api.redline.test:44559/api]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] userinfo in the origin [https://user:pw@api.redline.test:44559]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] trailing slash [https://api.redline.test:44559/]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] lookalike subdomain [https://api.redline.test.evil.example:44559]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
PASS [origin] unset [(empty)]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin — authReqs=0
RESULTS 0 failed of 10
```

PHASE 1 and 2 were re-run after the correction: 36/36 and 33/33 (two assertions were updated because a first enrollment now ends the local session).

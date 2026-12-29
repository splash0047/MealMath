# MealMath architecture

Revision 1.2 · 29 December 2026

## Local web pilot in v0.2

```mermaid
flowchart TD
    W["Expo web client"] --> P["Local session and PKCE"]
    P -->|Consent| S["Swiggy login"]
    S -->|Single-use code| P
    P --> A["Read-only tool allowlist"]
    A --> D["Menus and COD offers"]
    D --> E["Local combination search"]
    E --> H["Unverified food amounts"]
    A -->|Explicit check| C["Existing cart"]
    C --> M{"Exact bill match?"}
    M -->|Yes| B["Current cart total"]
    M -->|No| U["Check in Swiggy"]
```

See [pilot boundaries](Swiggy-pilot.md). The pilot does not modify carts. Zomato has no network connection.

## Offline demo

```mermaid
flowchart TD
    S["Demo account, provider and area"] --> M["Sample menus and offers"]
    F["Budget, filters and optional search"] --> C["Generate combinations"]
    M --> C
    C --> P{"Eligible basket?"}
    P -->|No| X["Skip"]
    P -->|Yes| Q{"All charges known?"}
    Q -->|Yes| E["Group estimates by budget"]
    Q -->|No| L["Check in app"]
    E --> B["Basket details"]
    L --> B
    B -->|User chooses| H["Provider homepage"]
```

All demo evaluation runs on the device. Bookmarks stay in memory and include the account, provider, area, outlet and exact basket. Only the user-initiated homepage link leaves the app.

The following three diagrams describe the proposed production service. Read [technical requirements](TRD.md) for scope and failure behavior.

## 1. System boundaries


```mermaid
flowchart TD
    U["Mobile client"] --> S["Session and consent"]
    U --> B["Provider sign-in in the system browser"]
    B -->|"Single-use callback"| S
    S <--> D[("PostgreSQL and token vault")]
    S --> A["Read-only provider adapters"]
    A <--> W["Swiggy with approved scope"]
    A -.-> Z["Zomato pending partner approval"]
    A --> E["Basket optimizer"]
    E <--> M[("Session memory")]
    E --> V["Quote validation"]
    V --> H["Scoped results and validated destination"]
    H -->|"User chooses to open"| P["Provider app"]
```

One app user can have different provider accounts. Never associate saved addresses by display label alone. Credentials remain with the provider. A vault holds the authorized token material. PostgreSQL holds references and consent. The optimizer works on a scoped list of products and terms.

## 2. Search, price check and handoff


```mermaid
sequenceDiagram
    participant U as Mobile client
    participant A as MealMath API
    participant P as Provider
    participant E as Pricing engine
    U->>A: Start connection
    A-->>U: Authorization URL and state
    U->>P: Authenticate in the system browser
    P-->>A: Callback with one-time code
    A->>P: Exchange code with PKCE
    P-->>A: Authorized scope and tokens
    U->>A: Select area and budget
    A->>P: Read offers and relevant menus
    P-->>A: Scoped terms and coverage
    A->>E: Evaluate combinations locally
    E-->>A: Candidate baskets and missing data
    A-->>U: Grouped results and expiry
    U->>A: Select one basket
    alt Approved read-only quote exists
        A->>P: Recheck exact basket
        P-->>A: Current bill or rejection
    else Quote unsupported
        A->>A: Keep an estimate or incomplete offer
    end
    A-->>U: Rechecked state and destination
    opt User chooses a validated outlet
        U->>P: Open outlet with no cart write
    end
```

The display may be incomplete even when login succeeds. The reader cannot infer all mobile offers from a partial feed. A changed total always returns to the user for review.

## 3. How a result earns its label


```mermaid
flowchart TD
    A{"Current context and time?"} -->|No| R["Discard and refresh"]
    A -->|Yes| B{"Explicit rejection?"}
    B -->|Yes| X["Exclude this basket"]
    B -->|No| C{"Known eligibility and terms?"}
    C -->|No| L["Check in app"]
    C -->|Yes| D{"Fresh exact reconciled quote?"}
    D -->|Yes| V["Verified"]
    D -->|No| E{"Complete estimates without conflict?"}
    E -->|Yes| F["Estimate"]
    E -->|No| L
```

Never promote missing charges to zero. A verified quote requires the same account, provider, outlet, address, channel, payment, membership, basket, revisions and positive applied discount. An expired quote cannot keep a verified label. A contradictory bill cannot silently revert to an estimate.

## Local offer scan experiment

```mermaid
flowchart TD
  A["User starts scan"] --> B{"Input"}
  B --> C["Selected screenshot"]
  B --> D["System sharing picker"]
  D -->|Cancel| E["End scan"]
  D -->|Grant| F["Copy one frame and stop sharing"]
  C --> G["On-device OCR"]
  F --> G
  G --> H{"One readable offer?"}
  H -->|No| E
  H -->|Yes| I["Review offer and dishes"]
  I -->|Confirmed| J["Compare before fees"]
  I -->|Clear| E
  J -->|Close or expire| E
```

An optional second menu capture requires another user action. [Offer scan](Offer-scan.md) has no path into provider sessions, verified bills or saved meals.

The [Android test APK](../pilot-android/README.md) reuses the single-frame service. The system chooser grants one session. The service releases capture, then the standalone host sends one JPEG to the embedded app with a per-request ID. The WebView runs the same local OCR worker used by the browser. The separate Expo debug client hands the bitmap to ML Kit instead.

## Optional local web scanner

The [hybrid pilot](Hybrid.md) runs separately from provider sign-in. A model can propose fields. Only validated terms can reach the pricing engine.

```mermaid
flowchart TD
    A[User-selected frame] --> B[Local OCR]
    B --> C[Menu rows]
    B --> D[Screen offer phrases]
    D -->|Local pilot| E[Qwen on loopback]
    D -->|Offline| F[Simple rules]
    E --> G[Validate against text]
    G -->|Mismatch or timeout| F
    G -->|Supported| H[Review terms and dishes]
    F -->|Supported| H
    F -->|Unclear| I[Request clearer scan]
    C --> H
    H -->|Confirm| J[Optimize baskets]
    J --> K[Show food price before fees]
```

## Android 0.3 pilot

The signed ARM64 build packages the exported UI, Tesseract, a native llama.cpp library and the pinned Qwen weights. Android runs inference from the aligned asset inside the APK. The app has no network permission. The ordinary Expo client does not expose this bridge.

```mermaid
flowchart TD
    A[Sample or photo] --> D[Local OCR]
    B[Android picker] --> C[Capture one frame and stop]
    C --> D
    D --> E[Filter offer phrases]
    D --> M[Menu rows]
    E --> F[Android worker]
    F --> G[Native Qwen]
    G --> H[Check ID and values]
    H -->|Valid| J[Review]
    H -->|Invalid or unavailable| I[Supported rules]
    I -->|Recognized| J
    I -->|Unclear| K[Rescan]
    M --> J
    J --> L[Rank baskets before fees]
```

A fresh request ID binds every reply to its scan. Cancellation invalidates that ID and stops inference. The worker releases each model and context after the request. Only the fixed embedded page gets a response.

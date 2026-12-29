# MealMath architecture

Revision 1.3 · 30 December 2026

## Local web pilot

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

## Device storage and restaurant handoff

```mermaid
flowchart TD
  A[Shared text] --> B{One full ordering URL?}
  B -->|No| C[Hide handoff]
  B -->|Yes| D[Strip tracking and display restaurant]
  D --> E[User checks restaurant and scan]
  F[Confirmed scan] --> E
  E -->|Save| G[Device bookmarks]
  E -->|Open| H[Validate URL in Android]
  G -->|Recheck and open| H
  H -->|Allowed| I[External ordering page]
```

The standalone app stores up to 30 explicitly saved combinations. Bookmarks include a timestamp and conditional price. They exclude images, raw text and credentials. The phone lab simulates sharing only in a separate developer browser process.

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

## Local offer scan

Use the system chooser for each scan. [Offer scan](Offer-scan.md) can use one additional menu reading with fresh consent. A confirmed result can be saved locally. It never becomes a verified provider bill.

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

## Android 0.4 pilot

The signed ARM64 build packages the exported UI, Tesseract, a native llama.cpp library and the pinned Qwen weights. Android runs inference from the aligned asset inside the APK. The app has no network permission. The ordinary Expo client does not expose this bridge.

```mermaid
flowchart TD
    B[Android picker] --> C{Detailed visible frame?}
    C -->|Timeout or stop| X[Show reason and allow retry]
    C -->|Yes| Y[Stop projection and queue one image]
    Y -->|App in foreground| Z[Send keyed chunks]
    Z --> D[Local OCR]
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

# BriefReady — Site Diagram

**Team:** MakeNoMistakes · **Product:** evidence-grounded scoping briefs from vague client requests
**Core rule:** No verbatim quote ⇒ never `Confirmed`. Zero silent AI assumptions.

---

## 1. Overall System Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser — Next.js Single Page (no login)"]
        UI["app/page.tsx<br/>Workflow shell + state machine"]
        IN["InputPanel<br/>Paste request / sample"]
        SR["SplitReview<br/>Original ⇄ Audit / Brief"]
        QP["QuestionsPanel<br/>Copy WhatsApp · Copy Brief"]
        LS[("localStorage<br/>Draft only")]
        UI --- IN
        UI --- SR
        UI --- QP
        UI <--> LS
    end

    subgraph Server["Vercel — Next.js Server"]
        API["POST /api/extract<br/>app/api/extract/route.ts"]
        PR["lib/providers.ts<br/>Groq → Gemini → Heuristic"]
        VE["lib/verification.ts<br/>Quote-Verification Engine"]
        ZD["Zod schema<br/>lib/types.ts"]
        API --> PR
        PR -->|"raw JSON"| ZD
        ZD --> VE
        VE -->|"verified BriefItem[] + statuses"| API
    end

    IN -->|"originalText"| API
    API -->|"verified brief"| SR
    QP -->|"plain text"| CLIP["Clipboard<br/>WhatsApp / Email"]
```

## 2. User Workflow (product flow)

```mermaid
flowchart TD
    A["1 · Paste client request<br/>WhatsApp / email / DM text"] --> B{"Empty or<br/>too short?"}
    B -->|"Yes"| B1["Inline prompt<br/>No API call"]
    B1 --> A
    B -->|"No"| C["2 · Analyze Request"]
    C --> D["Step 1 · Extracting scope items<br/>Groq → Gemini → Heuristic"]
    D --> E["Step 2 · Verifying quotes<br/>Deterministic code check"]
    E --> F{"API / provider<br/>failure?"}
    F -->|"Yes"| F1["Retry banner<br/>Pasted text preserved"]
    F1 --> C
    F -->|"No"| G["3 · Side-by-side review<br/>Original left · Audit right"]
    G --> H["4 · Edit brief +<br/>deliverables checklist"]
    H --> I["5 · Copy client questions<br/>or Copy Brief"]
    I --> J["Send to client → paste reply<br/>(Round 3 re-analysis)"]
```

## 3. Screen Layout — Desktop (split-screen)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ BriefReady                                   [🌙 Dark]  [Copy Brief]         │
│ Turning vague requests into verified briefs                                  │
├──────────────────────────────────┬───────────────────────────────────────────┤
│ ORIGINAL CLIENT REQUEST          │  VERIFIED AUDIT  ⇄  EDITABLE BRIEF        │
│                                  │                                           │
│  "Build a modern website         │  ✓ Confirmed (2)                          │
│   quickly. Need it fast."        │  ┌─────────────────────────────────────┐  │
│        ▲  ▲                      │  │ Deliverable: Website   ✓ Confirmed │  │
│        │  └─ highlights ─────────┼─►│  "modern website" (exact quote)    │  │
│        └──── highlights ─────────┼─►│ Feature / Deadline …               │  │
│                                  │  └─────────────────────────────────────┘  │
│  [click ⇄ scrolls to item]       │  ⚠ Unclear (2)                          │
│                                  │  ┌─────────────────────────────────────┐  │
│  ⚠ modern   ⚠ quickly            │  │ "modern" ⚠ vague — needs client   │  │
│                                  │  │ "quickly" ⚠ vague — needs client  │  │
│                                  │  └─────────────────────────────────────┘  │
│                                  │  ? Missing / To be confirmed (3)        │
│                                  │  ┌─────────────────────────────────────┐  │
│                                  │  │ Pages ......... To be confirmed   │  │
│                                  │  │ Deadline ...... To be confirmed   │  │
│                                  │  │ Content owner . To be confirmed   │  │
│                                  │  └─────────────────────────────────────┘  │
├──────────────────────────────────┴───────────────────────────────────────────┤
│ CLIENT QUESTIONS                        [Copy for WhatsApp / Email] [Copy Brief]│
│  1. How many pages?  2. What is deadline?  3. Who provides content?           │
└──────────────────────────────────────────────────────────────────────────────┘

Input state (before analysis):
┌──────────────────────────────────────────────────────────────────────────────┐
│ [ Paste the client request… (WhatsApp / email / DM)            ]             │
│ ⚠ Omit sensitive data — text is processed by AI APIs, stored only locally.   │
│ [ Try sample request ]                                    [ Analyze Request ] │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Mobile layout (collapses to tabs)

```text
┌─────────────────────────────────┐
│ BriefReady            [🌙]      │
├─────────────────────────────────┤
│ [ Original ] [ Brief & Audit ]  │  ← tab switcher replaces split-screen
├─────────────────────────────────┤
│  active tab content             │
│  (same components, stacked)     │
├─────────────────────────────────┤
│ [Copy for WhatsApp / Email]     │
└─────────────────────────────────┘
```

## 4. Component Tree

```mermaid
flowchart TD
    PAGE["app/page.tsx<br/>phase: input | processing | review"]
    PAGE --> IP["InputPanel.tsx<br/>textarea · sample · notice · guard"]
    PAGE --> SR["SplitReview.tsx<br/>responsive: split → tabs"]
    PAGE --> QL["QuestionsPanel.tsx<br/>prioritised questions · copy actions"]
    SR --> ORG["OriginalPanel<br/>verbatim text + &lt;mark&gt; highlights"]
    SR --> AUD["AuditList.tsx<br/>Confirmed / Unclear / Missing groups"]
    SR --> BE["BriefEditor.tsx<br/>inline fields + checklist<br/>Edited by user tag"]
    AUD --> SB["StatusBadge.tsx<br/>color + icon + text"]
    BE --> SB

    subgraph LIB["lib/"]
        T["types.ts — frozen contracts"]
        N["normalize.ts — shared normalisation"]
        V["verification.ts — R1–R5 downgrade"]
        P["prompts.ts / providers.ts"]
        H["heuristic.ts — offline fallback"]
        S["storage.ts — localStorage"]
    end
    PAGE -.-> T
    PAGE -.-> S
    SR -.-> N
```

## 5. Extraction + Verification Pipeline (sequence)

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser (React)
    participant API as /api/extract
    participant G as Groq GPT-OSS 120B
    participant GM as Gemini Flash
    participant H as Heuristic (offline)
    participant V as Verification Engine

    U->>B: Paste request → Analyze
    B->>API: POST { originalText }
    API->>G: extract (fixed prompt, temp ≈ 0)
    alt Groq fails / timeout / 429
        G-->>API: error
        API->>GM: same prompt + schema
        alt Gemini also fails
            GM-->>API: error
            API->>H: offline rule-based extraction
            H-->>API: same JSON shape
        else Gemini succeeds
            GM-->>API: JSON
        end
    else Groq succeeds
        G-->>API: JSON
    end
    API->>API: Zod validate (repair once → 502)
    API->>V: items + sourceQuote + numbersOrDates
    V-->>API: verified statuses (confirmed / unclear / missing)
    API-->>B: { items, vagueTerms, missingFields, questions }
    B-->>U: Split-screen brief (only after verification)
    Note over U,B: User edits → "Edited by user" · Copy → WhatsApp/Email
```

## 6. Quote-Verification Engine (core logic)

```mermaid
flowchart TD
    S["BriefItem + sourceQuote<br/>+ originalText"] --> N["Normalize both<br/>case · whitespace · curly quotes"]
    N --> R1{"R1 · Quote empty<br/>or &lt; 3 chars?"}
    R1 -->|"Yes"| X["Unverified → Missing<br/>To be confirmed + question"]
    R1 -->|"No"| R2{"R2 · original.includes(quote)?"}
    R2 -->|"No"| X
    R2 -->|"Yes"| R3{"R3 · Every number/date<br/>in value appears in quote?"}
    R3 -->|"No"| X
    R3 -->|"Yes"| R4{"R4 · Contains vague term?<br/>modern · simple · ASAP · quickly…"}
    R4 -->|"Yes"| U["⚠ Unclear<br/>words exist, meaning open"]
    R4 -->|"No"| C["✓ Confirmed<br/>exact quote shown beside item"]
    X --> Q["Added to client questions"]
    U --> Q
```

**Status legend:** ✓ `Confirmed` (green, verbatim quote) · ⚠ `Unclear` (amber, vague wording) · ? `Missing/Unverified` (grey/red, “To be confirmed”).

> Limitation: a matching quote proves the words exist, not that the AI interpreted them correctly — hence the quote is always displayed for human review.

## 7. UI State Machine

```mermaid
stateDiagram-v2
    [*] --> Input
    Input --> Input: too short → inline prompt (no API call)
    Input --> Processing: Analyze Request
    Processing --> Processing: Step 1 Extracting → Step 2 Verifying
    Processing --> Input: API failure → retry banner (text preserved)
    Processing --> Review: verified results only
    Review --> Edit: Audit ⇄ Editable Brief
    Edit --> Review: switch view
    Review --> Copied: Copy Questions / Copy Brief
    Copied --> Review
    Review --> Processing: Round 3 — paste client reply, re-analyse
```

## 8. Data Model

```mermaid
erDiagram
    BRIEF ||--o{ BRIEF_ITEM : contains
    BRIEF_ITEM ||--o| SOURCE_QUOTE : "cites (if confirmed/unclear)"
    BRIEF {
        string originalText
        string[] vagueTerms
        string[] missingFields
        string savedAt "localStorage only"
    }
    BRIEF_ITEM {
        string id
        string field "Pages | Deadline | Deliverable: …"
        string value "or: To be confirmed"
        enum status "confirmed | unclear | missing | unverified"
        string numbersOrDates
        boolean editedByUser
    }
    SOURCE_QUOTE {
        string text "exact substring of originalText"
    }
    BRIEF ||--o{ QUESTION : "generates from unclear + missing"
    QUESTION {
        string text "prioritised, plain-language"
    }
```

## 9. Deployment & Stack

```mermaid
flowchart LR
    DEV["Local dev<br/>npm run dev"] --> VER["Vercel<br/>public URL — no sign-in"]
    VER --> JUDGE["Judge / user<br/>any browser"]
    subgraph ENV["Server env only (never NEXT_PUBLIC_)"]
        GK["GROQ_API_KEY"]
        MK["GEMINI_API_KEY"]
    end
    VER -.-> ENV
    subgraph NO["Explicitly NOT in MVP"]
        NA["No login / accounts"]
        NB["No database"]
        NC["No chat/email sync"]
        ND["No PDF export"]
    end
```

**Stack:** Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · Zod · Groq (GPT-OSS 120B) → Gemini Flash fallback → heuristic offline · `localStorage` · Vercel.

## 10. Round 3 Direction (dashed = future, not in current build)

```mermaid
flowchart LR
    NOW["Round 2 MVP<br/>Paste → Verify → Edit → Copy"] -.-> R1["Round-trip reply re-analysis<br/>Missing → Confirmed diffing"]
    NOW -.-> R2["Saved client job records<br/>draft / awaiting / confirmed"]
    NOW -.-> R3["Sign-off exports<br/>PDF · Markdown"]
    NOW -.-> R4["`.txt` chat intake +<br/>multilingual / Hinglish"]
```

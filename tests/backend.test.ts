import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { POST } from "@/app/api/extract/route";
import { runHeuristic } from "@/lib/heuristic";
import { normalize } from "@/lib/normalize";
import {
  EXTRACTION_SYSTEM_PROMPT,
  PROMPT_VERSION,
  buildExtractionUserMessage,
} from "@/lib/prompts";
import {
  SchemaValidationError,
  extractWithFallback,
} from "@/lib/providers";
import {
  ExtractionResultSchema,
  MAX_INPUT_CHARS,
  parseJsonCandidate,
} from "@/lib/schema";
import { UNRESOLVED_VALUE, type ExtractionResult } from "@/lib/types";
import { verify } from "@/lib/verification";

const SAMPLE_VAGUE = "Build a modern website quickly";

const VALID_EXTRACTION: ExtractionResult = {
  items: [
    {
      id: "item-1",
      field: "Deliverable: Website",
      value: "modern website",
      proposedStatus: "unclear",
      sourceQuote: "modern website",
      numbersOrDates: [],
    },
    {
      id: "item-2",
      field: "Deadline",
      value: "quickly",
      proposedStatus: "unclear",
      sourceQuote: "quickly",
      numbersOrDates: [],
    },
    {
      id: "item-3",
      field: "Pages",
      value: UNRESOLVED_VALUE,
      proposedStatus: "missing",
      sourceQuote: null,
      numbersOrDates: [],
    },
  ],
  vagueTerms: ["modern", "quickly"],
  missingFields: ["Pages", "Deadline", "Content owner"],
  questions: ["How many pages should the website have?"],
};

function groqJsonResponse(content: string, status = 200): Response {
  if (status !== 200) {
    return new Response(JSON.stringify({ error: "upstream error" }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function geminiJsonResponse(
  parts: Array<{ text?: string; thought?: boolean }>,
  status = 200
): Response {
  if (status !== 200) {
    return new Response(JSON.stringify({ error: "upstream error" }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(
    JSON.stringify({ candidates: [{ content: { parts } }] }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

describe("prompts & schema (S1a / S1b)", () => {
  it("defines PROMPT_VERSION and fences client text as data", () => {
    assert.match(PROMPT_VERSION, /^\d+\.\d+\.\d+$/);
    assert.ok(EXTRACTION_SYSTEM_PROMPT.includes("untrusted DATA"));
    const userMsg = buildExtractionUserMessage(SAMPLE_VAGUE);
    assert.ok(userMsg.includes(`<<<CLIENT TEXT>>>\n${SAMPLE_VAGUE}\n<<</CLIENT TEXT>>>`));
  });

  it("parseJsonCandidate strips markdown code fences and rejects invalid JSON", () => {
    const fenced = "```json\n" + JSON.stringify(VALID_EXTRACTION) + "\n```";
    const parsed = parseJsonCandidate(fenced);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(ExtractionResultSchema.safeParse(parsed.data).success, true);
    }

    assert.equal(parseJsonCandidate("not json").ok, false);
    assert.equal(parseJsonCandidate("   ").ok, false);
  });
});

describe("extractWithFallback() — provider chain & retry (S1b / S2a / S2b)", () => {
  it("uses Groq primary with reasoning_format='parsed' and skips Gemini when Groq succeeds", async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, body: JSON.parse(String(init?.body)) });
      return groqJsonResponse(JSON.stringify(VALID_EXTRACTION));
    };

    const outcome = await extractWithFallback(SAMPLE_VAGUE, {
      fetchImpl,
      env: {
        NODE_ENV: "test",
        GROQ_API_KEY: "test-groq-key",
        GEMINI_API_KEY: "test-gemini-key",
      },
    });

    assert.equal(outcome.provider, "groq");
    assert.deepEqual(outcome.fallbackFrom, []);
    assert.equal(outcome.repairRetried, false);
    assert.equal(calls.length, 1);
    assert.ok(calls[0]?.url.includes("api.groq.com"));
    assert.equal(calls[0]?.body.reasoning_format, "parsed");
    assert.equal(calls[0]?.body.reasoning_effort, "low");
    assert.equal(calls[0]?.body.temperature, 0);
  });

  it("falls back to Gemini with identical prompt, header auth, and strips thought parts on Groq 429/5xx/401/timeout", async () => {
    const scenarios: Array<{
      label: string;
      groqResponder: () => Promise<Response>;
      expectedReason: string;
    }> = [
      {
        label: "429 rate limit",
        groqResponder: async () => groqJsonResponse("", 429),
        expectedReason: "groq:http_429",
      },
      {
        label: "500 server error",
        groqResponder: async () => groqJsonResponse("", 500),
        expectedReason: "groq:http_5xx",
      },
      {
        label: "401 bad key",
        groqResponder: async () => groqJsonResponse("", 401),
        expectedReason: "groq:http_auth",
      },
      {
        label: "AbortError timeout",
        groqResponder: async () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          throw err;
        },
        expectedReason: "groq:timeout",
      },
    ];

    for (const scenario of scenarios) {
      let groqBody: { messages?: Array<{ role: string; content: string }> } = {};
      let geminiUrl = "";
      let geminiApiKeyHeader = "";
      let geminiBody: {
        systemInstruction?: { parts?: Array<{ text: string }> };
        contents?: Array<{ parts?: Array<{ text: string }> }>;
      } = {};

      const fetchImpl: typeof fetch = async (input, init) => {
        const url = String(input);
        if (url.includes("api.groq.com")) {
          groqBody = JSON.parse(String(init?.body));
          return scenario.groqResponder();
        }
        geminiUrl = url;
        const headers = new Headers(init?.headers);
        geminiApiKeyHeader = headers.get("x-goog-api-key") ?? "";
        geminiBody = JSON.parse(String(init?.body));
        return geminiJsonResponse([
          { text: "internal reasoning", thought: true },
          { text: JSON.stringify(VALID_EXTRACTION) },
        ]);
      };

      const outcome = await extractWithFallback(SAMPLE_VAGUE, {
        fetchImpl,
        env: {
          NODE_ENV: "test",
          GROQ_API_KEY: "test-groq-key",
          GEMINI_API_KEY: "test-gemini-key",
        },
      });

      assert.equal(outcome.provider, "gemini", scenario.label);
      assert.deepEqual(outcome.fallbackReasons, [scenario.expectedReason], scenario.label);
      assert.ok(!geminiUrl.includes("key="), "Gemini key must not appear in URL");
      assert.equal(geminiApiKeyHeader, "test-gemini-key");
      assert.equal(
        geminiBody.systemInstruction?.parts?.[0]?.text,
        groqBody.messages?.[0]?.content,
        "System prompt must be identical across Groq and Gemini"
      );
      assert.equal(
        geminiBody.contents?.[0]?.parts?.[0]?.text,
        groqBody.messages?.[1]?.content,
        "User message must be identical across Groq and Gemini"
      );
    }
  });

  it("retries malformed JSON exactly once and succeeds if repair retry is valid", async () => {
    let callCount = 0;
    const fetchImpl: typeof fetch = async () => {
      callCount += 1;
      if (callCount === 1) {
        return groqJsonResponse("{bad json");
      }
      return groqJsonResponse(JSON.stringify(VALID_EXTRACTION));
    };

    const outcome = await extractWithFallback(SAMPLE_VAGUE, {
      fetchImpl,
      env: { NODE_ENV: "test", GROQ_API_KEY: "test-groq-key" },
    });

    assert.equal(callCount, 2);
    assert.equal(outcome.provider, "groq");
    assert.equal(outcome.repairRetried, true);
  });

  it("throws SchemaValidationError after 2 malformed JSON responses (never loops forever)", async () => {
    let callCount = 0;
    const fetchImpl: typeof fetch = async () => {
      callCount += 1;
      return groqJsonResponse(JSON.stringify({ wrong: true }));
    };

    await assert.rejects(
      () =>
        extractWithFallback(SAMPLE_VAGUE, {
          fetchImpl,
          env: {
            NODE_ENV: "test",
            GROQ_API_KEY: "test-groq-key",
            GEMINI_API_KEY: "test-gemini-key",
          },
        }),
      SchemaValidationError
    );
    assert.equal(callCount, 2);
  });

  it("falls back to heuristic when both Groq and Gemini fail", async () => {
    const fetchImpl: typeof fetch = async () => groqJsonResponse("", 503);

    const outcome = await extractWithFallback(SAMPLE_VAGUE, {
      fetchImpl,
      env: {
        NODE_ENV: "test",
        GROQ_API_KEY: "test-groq-key",
        GEMINI_API_KEY: "test-gemini-key",
      },
    });

    assert.equal(outcome.provider, "heuristic");
    assert.deepEqual(outcome.fallbackFrom, ["groq", "gemini"]);
    assert.equal(ExtractionResultSchema.safeParse(outcome.result).success, true);
  });

  it("ignores FORCE_GROQ_FAIL in production mode", async () => {
    let groqCalled = false;
    const fetchImpl: typeof fetch = async () => {
      groqCalled = true;
      return groqJsonResponse(JSON.stringify(VALID_EXTRACTION));
    };

    const outcome = await extractWithFallback(SAMPLE_VAGUE, {
      fetchImpl,
      env: {
        NODE_ENV: "production",
        FORCE_GROQ_FAIL: "1",
        GROQ_API_KEY: "test-groq-key",
      },
    });

    assert.equal(groqCalled, true);
    assert.equal(outcome.provider, "groq");
  });
});

describe("runHeuristic() (S2c)", () => {
  it("flags modern/quickly unclear, marks pages/deadline/owner missing, invents zero numbers", () => {
    const raw = runHeuristic(SAMPLE_VAGUE);
    assert.equal(ExtractionResultSchema.safeParse(raw).success, true);

    const verified = verify(raw, SAMPLE_VAGUE);
    assert.ok(verified.vagueTerms.includes("modern"));
    assert.ok(verified.vagueTerms.includes("quickly"));
    assert.ok(verified.missingFields.includes("Pages"));
    assert.ok(verified.missingFields.includes("Deadline"));
    assert.ok(verified.missingFields.includes("Content owner"));
    assert.equal(
      verified.items.some((i) => i.status === "confirmed"),
      false
    );
    for (const item of verified.items) {
      assert.equal(item.numbersOrDates.length, 0);
      if (item.sourceQuote !== null) {
        assert.ok(normalize(SAMPLE_VAGUE).includes(normalize(item.sourceQuote)));
      }
    }
  });

  it("extracts and confirms concrete scope facts verbatim", () => {
    const text =
      "Need a 5-page website with a contact form by 30 June. I will provide all text and images.";
    const verified = verify(runHeuristic(text), text);

    const pages = verified.items.find((i) => i.field === "Pages");
    const deadline = verified.items.find((i) => i.field === "Deadline");
    const contact = verified.items.find((i) => i.field === "Feature: Contact form");
    const owner = verified.items.find((i) => i.field === "Content owner");

    assert.equal(pages?.status, "confirmed");
    assert.equal(deadline?.status, "confirmed");
    assert.equal(contact?.status, "confirmed");
    assert.equal(owner?.status, "confirmed");
    assert.equal(owner?.sourceQuote, "I will provide all text and images");
    assert.equal(
      verified.questions.filter((q) => /sign[-\s]?off/.test(q.toLowerCase())).length,
      1
    );
  });

  it("keeps the launch deadline and content owner on the clear zero-gap request", () => {
    const text =
      "We need a 5-page marketing website (Home, About, Services, Case Studies, Contact) with a contact form and newsletter signup form. All 5 pages must be mobile-responsive and deployed to Vercel. Our marketing lead Priya Sharma will provide all final text copy and brand images by 10 June 2026. Target launch deadline is 30 June 2026. Definition of done: all 5 pages live on our custom domain with working form submissions tested.";
    const verified = verify(runHeuristic(text), text);
    const deadline = verified.items.find((item) => item.field === "Deadline");
    const owner = verified.items.find((item) => /content owner/i.test(item.field));
    const done = verified.items.find((item) => /definition of done/i.test(item.field));

    assert.equal(deadline?.status, "confirmed");
    assert.match(deadline?.sourceQuote ?? "", /30 June 2026/);
    assert.equal(owner?.status, "confirmed");
    assert.match(owner?.sourceQuote ?? "", /Priya Sharma will provide/i);
    assert.equal(done?.status, "confirmed");
    assert.equal(verified.items.some((item) => item.status === "missing"), false);
    assert.deepEqual(verified.questions, []);
  });
});

describe("POST /api/extract route handler (S1c / S2d)", () => {
  const savedGroq = process.env.GROQ_API_KEY;
  const savedGemini = process.env.GEMINI_API_KEY;
  const savedFetch = globalThis.fetch;

  it("rejects malformed JSON, empty, and too-short inputs with 400 { error }", async () => {
    const badJson = await POST(
      new Request("http://localhost:3000/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      })
    );
    assert.equal(badJson.status, 400);
    assert.deepEqual(Object.keys(await badJson.json()), ["error"]);

    const shortReq = await POST(
      new Request("http://localhost:3000/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalText: "hi" }),
      })
    );
    assert.equal(shortReq.status, 400);
    assert.deepEqual(Object.keys(await shortReq.json()), ["error"]);
  });

  it("rejects oversized text and oversized Content-Length with 413 { error }", async () => {
    const tooLong = await POST(
      new Request("http://localhost:3000/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalText: "a".repeat(MAX_INPUT_CHARS + 1) }),
      })
    );
    assert.equal(tooLong.status, 413);
    assert.deepEqual(Object.keys(await tooLong.json()), ["error"]);

    const hugeHeader = await POST(
      new Request("http://localhost:3000/api/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": "100000",
        },
        body: JSON.stringify({ originalText: SAMPLE_VAGUE }),
      })
    );
    assert.equal(hugeHeader.status, 413);
    assert.deepEqual(Object.keys(await hugeHeader.json()), ["error"]);
  });

  it("returns 200 verified JSON via heuristic when both keys are absent", async () => {
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await POST(
        new Request("http://localhost:3000/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ originalText: SAMPLE_VAGUE }),
        })
      );
      assert.equal(res.status, 200);
      const json = (await res.json()) as {
        items: Array<{ status: string }>;
        vagueTerms: string[];
        missingFields: string[];
        questions: string[];
      };
      assert.ok(Array.isArray(json.items));
      assert.ok(json.vagueTerms.includes("modern"));
      assert.ok(json.missingFields.includes("Pages"));
      assert.ok(json.questions.length > 0);
      assert.equal(
        json.items.some((i) => i.status === "confirmed"),
        false
      );
    } finally {
      if (savedGroq !== undefined) process.env.GROQ_API_KEY = savedGroq;
      if (savedGemini !== undefined) process.env.GEMINI_API_KEY = savedGemini;
    }
  });

  it("returns 502 { error } only (no leak) when LLM emits malformed JSON twice", async () => {
    process.env.GROQ_API_KEY = "test-key-secret-value";
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "NOT JSON secret_leak_marker" } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    try {
      const res = await POST(
        new Request("http://localhost:3000/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ originalText: SAMPLE_VAGUE }),
        })
      );
      assert.equal(res.status, 502);
      const text = await res.text();
      assert.ok(!text.includes("secret_leak_marker"));
      assert.ok(!text.includes("test-key-secret-value"));
      assert.deepEqual(Object.keys(JSON.parse(text)), ["error"]);
    } finally {
      globalThis.fetch = savedFetch;
      if (savedGroq === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = savedGroq;
    }
  });
});

describe("static secret-hygiene guard", () => {
  it("never exposes GROQ or GEMINI keys via NEXT_PUBLIC_ in app/ or lib/", () => {
    const files = [...walkFiles("app"), ...walkFiles("lib")];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      assert.ok(
        !/NEXT_PUBLIC_.*(?:GROQ|GEMINI|API_KEY)/i.test(content),
        `Forbidden NEXT_PUBLIC_ secret reference found in ${file}`
      );
    }
  });
});

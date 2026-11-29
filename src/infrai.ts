const BASE_URL = "https://api.infrai.cc";

type Envelope<T> = {
  ok: boolean;
  data: T;
  error?: {
    code?: string;
    message?: string;
    hint?: string;
  };
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  status: number;
  details: Envelope<unknown>["error"];

  constructor(status: number, details: Envelope<unknown>["error"]) {
    super(details?.message || details?.hint || details?.code || "Infrai request failed");
    this.status = status;
    this.details = details;
  }
}

function getApiKey(): string {
  const key = process.env.INFRAI_API_KEY;
  if (!key) {
    throw new Error("INFRAI_API_KEY is required");
  }
  return key;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelayMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (!Number.isNaN(seconds) && seconds >= 0) {
      return seconds * 1000;
    }
  }
  return Math.min(1000 * Math.pow(2, attempt), 8000);
}

async function post<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<{ data: T; metadata?: Record<string, unknown> }> {
  const key = getApiKey();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...headers
      },
      body: JSON.stringify(body)
    });

    const envelope = (await response.json()) as Envelope<T>;

    if (envelope.ok) {
      return { data: envelope.data, metadata: envelope.metadata };
    }

    if (response.status === 429 && attempt < 2) {
      await sleep(retryDelayMs(attempt, response.headers.get("Retry-After")));
      continue;
    }

    throw new InfraiError(response.status, envelope.error);
  }

  throw new Error("Unexpected retry exit");
}

export const infrai = {
  sms: {
    batch: {
      send: (body: unknown, headers?: Record<string, string>) => post<{ message_ids?: string[] }>("/v1/sms/batch/send", body, headers)
    }
  }
};

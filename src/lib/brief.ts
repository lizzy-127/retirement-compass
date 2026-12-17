const ENDPOINT = import.meta.env.VITE_BRIEF_ENDPOINT ?? '/api/brief';

/** Ask the backend proxy for an AI review brief. The API key lives on the server only. */
export async function fetchBrief(prompt: string): Promise<string> {
  let delay = 1000;
  for (let attempt = 0; attempt <= 2; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (res.ok) {
      const { text } = await res.json();
      if (!text) throw new Error('Empty response from brief service');
      return text;
    }
    if (attempt < 2 && (res.status === 429 || res.status >= 502)) {
      await new Promise((r) => setTimeout(r, delay));
      delay *= 2;
      continue;
    }
    throw new Error(`Brief service returned status ${res.status}`);
  }
  throw new Error('Brief service unavailable');
}

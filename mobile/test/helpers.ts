import { vi } from 'vitest';

export interface Call { url: string; method: string; headers: Record<string, string>; body: unknown }

// Remplace fetch ; chaque réponse est consommée dans l'ordre (la dernière est répétée).
export function mockFetch(...responses: Array<{ status?: number; body?: unknown; raw?: string }>)
{
    const calls: Call[] = [];
    let i = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) =>
    {
        calls.push({
            url,
            method: init.method ?? 'GET',
            headers: (init.headers ?? {}) as Record<string, string>,
            body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
        });
        const r = responses[Math.min(i++, responses.length - 1)] ?? {};
        const status = r.status ?? 200;
        const text = r.raw ?? (r.body === undefined ? '' : JSON.stringify(r.body));
        return { status, ok: status >= 200 && status < 300, text: async () => text } as Response;
    }));
    return calls;
}

import { BadGatewayException, Injectable, NotFoundException } from '@nestjs/common';

export interface MusicTrack
{
    provider: 'deezer';
    externalId: string;
    title: string;
    artist: string | null;
    durationSec: number | null;
    cover: string | null;
    previewUrl: string | null;
}

interface DeezerTrack
{
    id?: number;
    title?: string;
    duration?: number;
    preview?: string;
    artist?: { name?: string };
    album?: { cover_medium?: string };
}

const DEEZER_API = 'https://api.deezer.com';

export function mapDeezerTrack(t: DeezerTrack): MusicTrack | null
{
    if (typeof t.id !== 'number' || !t.title)
        return null;
    return {
        provider: 'deezer',
        externalId: String(t.id),
        title: t.title,
        artist: t.artist?.name ?? null,
        durationSec: typeof t.duration === 'number' ? t.duration : null,
        cover: t.album?.cover_medium ?? null,
        previewUrl: t.preview || null,
    };
}

// Proxy Deezer : le mobile ne parle qu'à notre API (pas de CORS, pas de clé exposée, un seul point d'entrée).
@Injectable()
export class MusicService
{
    private async deezer<T>(path: string): Promise<T>
    {
        let res: Response;
        try
        {
            res = await fetch(`${DEEZER_API}${path}`, { signal: AbortSignal.timeout(5000) });
        }
        catch
        {
            throw new BadGatewayException('Deezer is unreachable');
        }
        if (!res.ok)
            throw new BadGatewayException('Deezer request failed');
        const body = (await res.json()) as T & { error?: { code?: number } };
        if (body.error)
            throw new NotFoundException('Track not found');
        return body;
    }

    async search(query: string, limit = 20): Promise<MusicTrack[]>
    {
        const body = await this.deezer<{ data?: DeezerTrack[] }>(
            `/search?q=${encodeURIComponent(query)}&limit=${limit}`,
        );
        return (body.data ?? []).map(mapDeezerTrack).filter((t): t is MusicTrack => t !== null);
    }

    // Les URLs de preview Deezer expirent : on les re-demande au moment de lire.
    async getTrack(id: string): Promise<MusicTrack>
    {
        const track = mapDeezerTrack(await this.deezer<DeezerTrack>(`/track/${encodeURIComponent(id)}`));
        if (!track)
            throw new NotFoundException('Track not found');
        return track;
    }
}

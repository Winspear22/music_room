// mm:ss pour une durée en secondes ('' si inconnue)
export function formatDuration(sec: number | null): string
{
    if (sec === null)
        return '';
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

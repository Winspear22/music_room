// Fondation "radio" : file de lecture individuelle, pure (aucune I/O, aucun fournisseur).
// Trois systèmes restent indépendants :
//   1. édition collaborative de playlist (révisions, WebSocket)  -> hors de ce fichier
//   2. lecture individuelle (ce fichier : ordre, shuffle, repeat, suivant/précédent)
//   3. écoute synchronisée multi-utilisateurs                     -> non implémentée (mission ultérieure)
// Rappel : avec Deezer, seuls des extraits de 30 s sont disponibles ; ce n'est pas du streaming intégral.

export type RepeatMode = 'off' | 'one' | 'all';

export interface QueueItem
{
    // Identifiant interne unique dans la file (une même piste peut apparaître deux fois)
    entryId: string;
    trackId: string;
}

export interface PlaybackQueueState
{
    items: QueueItem[];
    // Ordre de lecture : indices dans items (identité si shuffle désactivé)
    order: number[];
    // Position courante dans order (-1 = rien en cours)
    position: number;
    shuffle: boolean;
    repeat: RepeatMode;
}

export type RandomFn = () => number;

function identity(n: number): number[]
{
    return Array.from({ length: n }, (_, i) => i);
}

// Fisher-Yates ; garde l'élément courant en tête pour ne pas couper la lecture
function shuffled(n: number, keepFirst: number | null, random: RandomFn): number[]
{
    const rest = identity(n).filter((i) => i !== keepFirst);
    for (let i = rest.length - 1; i > 0; i--)
    {
        const j = Math.floor(random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return keepFirst === null ? rest : [keepFirst, ...rest];
}

export class PlaybackQueue
{
    private state: PlaybackQueueState;

    constructor(items: QueueItem[] = [], private readonly random: RandomFn = Math.random)
    {
        this.state = { items: [...items], order: identity(items.length), position: items.length ? 0 : -1, shuffle: false, repeat: 'off' };
    }

    static fromState(state: PlaybackQueueState, random: RandomFn = Math.random): PlaybackQueue
    {
        const q = new PlaybackQueue([], random);
        q.state = { ...state, items: [...state.items], order: [...state.order] };
        return q;
    }

    snapshot(): PlaybackQueueState
    {
        return { ...this.state, items: [...this.state.items], order: [...this.state.order] };
    }

    current(): QueueItem | null
    {
        const { position, order, items } = this.state;
        return position < 0 ? null : items[order[position]] ?? null;
    }

    upcoming(): QueueItem[]
    {
        const { position, order, items } = this.state;
        return order.slice(position + 1).map((i) => items[i]);
    }

    private currentItemIndex(): number | null
    {
        const { position, order } = this.state;
        return position < 0 ? null : order[position];
    }

    setRepeat(mode: RepeatMode): void
    {
        this.state.repeat = mode;
    }

    setShuffle(enabled: boolean): void
    {
        if (enabled === this.state.shuffle)
            return;
        const cur = this.currentItemIndex();
        const n = this.state.items.length;
        this.state.shuffle = enabled;
        this.state.order = enabled ? shuffled(n, cur, this.random) : identity(n);
        this.state.position = cur === null ? (n ? 0 : -1) : this.state.order.indexOf(cur);
    }

    // Fin naturelle d'une piste : respecte repeat 'one'
    onTrackEnded(): QueueItem | null
    {
        if (this.state.repeat === 'one')
            return this.current();
        return this.next();
    }

    // Action utilisateur "suivant" : repeat 'one' ne bloque pas le passage manuel
    next(): QueueItem | null
    {
        const { position, order, repeat } = this.state;
        if (!order.length)
            return null;
        if (position + 1 < order.length)
            this.state.position = position + 1;
        else if (repeat === 'all')
        {
            if (this.state.shuffle)
                this.state.order = shuffled(order.length, null, this.random);
            this.state.position = 0;
        }
        else
        {
            this.state.position = -1; // fin de file
            return null;
        }
        return this.current();
    }

    previous(): QueueItem | null
    {
        const { position, order, repeat } = this.state;
        if (!order.length)
            return null;
        if (position > 0)
            this.state.position = position - 1;
        else if (repeat === 'all')
            this.state.position = order.length - 1;
        else
            this.state.position = 0;
        return this.current();
    }

    // File dynamique : ajout en fin, ou juste après la piste courante ("lire ensuite")
    enqueue(item: QueueItem, playNext = false): void
    {
        if (this.state.items.some((i) => i.entryId === item.entryId))
            return; // idempotent
        this.state.items.push(item);
        const idx = this.state.items.length - 1;
        if (playNext && this.state.position >= 0)
            this.state.order.splice(this.state.position + 1, 0, idx);
        else
            this.state.order.push(idx);
        if (this.state.position < 0 && this.state.items.length === 1)
            this.state.position = 0;
    }

    remove(entryId: string): void
    {
        const idx = this.state.items.findIndex((i) => i.entryId === entryId);
        if (idx < 0)
            return;
        const cur = this.currentItemIndex();
        const orderPos = this.state.order.indexOf(idx);
        this.state.items.splice(idx, 1);
        this.state.order = this.state.order.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i));
        if (!this.state.order.length)
            this.state.position = -1;
        else if (cur === idx)
            this.state.position = Math.min(orderPos, this.state.order.length - 1);
        else if (orderPos < this.state.position)
            this.state.position -= 1;
    }

    jumpTo(entryId: string): QueueItem | null
    {
        const idx = this.state.items.findIndex((i) => i.entryId === entryId);
        if (idx < 0)
            return null;
        this.state.position = this.state.order.indexOf(idx);
        return this.current();
    }
}

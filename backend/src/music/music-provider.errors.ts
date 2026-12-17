import { type MusicProviderId } from './music-provider.types.js';

export type MusicProviderErrorKind =
    | 'invalid_id'        // identifiant externe mal formé
    | 'not_found'         // ressource inexistante chez le fournisseur
    | 'bad_request'       // paramètres refusés par le fournisseur
    | 'rate_limited'      // quota fournisseur (ou quota sortant local) atteint
    | 'timeout'           // pas de réponse dans le délai
    | 'unavailable'       // panne / 5xx / réseau
    | 'invalid_response'  // réponse non conforme au schéma attendu
    | 'unsupported';      // capacité non disponible (ex: API de compte Deezer fermée)

// Erreur fournisseur normalisée : le domaine ne voit jamais d'erreur HTTP brute de Deezer
export class MusicProviderError extends Error
{
    constructor(
        readonly provider: MusicProviderId,
        readonly kind: MusicProviderErrorKind,
        message: string,
        readonly retryable = false,
    )
    {
        super(message);
        this.name = 'MusicProviderError';
    }
}

export function isMusicProviderError(err: unknown): err is MusicProviderError
{
    return err instanceof MusicProviderError;
}

import { Ionicons } from '@expo/vector-icons';
import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { ApiError, type TokenPair } from '../api/client';
import { type PublicProfile, searchUsers } from '../api/friends';
import * as api from '../api/playlists';
import { useConfirm } from '../components/ConfirmModal';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { useToast } from '../components/ToastProvider';
import { COLORS, styles } from '../styles/styles';
import { formatDuration } from '../utils/format';

interface Props
{
    apiUrl: string;
    tokens: TokenPair;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
    onSessionExpired: () => Promise<void>;
}

const POLL_MS = 4000;

export function PlaylistsScreen({ apiUrl, tokens, onTokensRefreshed, onSessionExpired }: Props)
{
    const toast = useToast();
    const { confirm } = useConfirm();
    const a: api.Api = { apiUrl, tokens, onTokensRefreshed };
    const aRef = useRef(a);
    aRef.current = a;

    const [list, setList] = useState<api.PlaylistSummary[] | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const [detail, setDetail] = useState<api.PlaylistDetail | null>(null);
    const [newName, setNewName] = useState('');
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<api.MusicTrack[]>([]);
    const [searching, setSearching] = useState(false);
    const [userQuery, setUserQuery] = useState('');
    const [userResults, setUserResults] = useState<PublicProfile[]>([]);
    const [playingId, setPlayingId] = useState<string | null>(null);

    const playerRef = useRef<AudioPlayer | null>(null);
    const detailRef = useRef<api.PlaylistDetail | null>(null);
    detailRef.current = detail;

    const fail = useCallback(async (err: unknown) =>
    {
        if (err instanceof ApiError && err.status === 401)
        {
            await onSessionExpired();
            return;
        }
        toast.showToast(err instanceof Error ? err.message : 'Erreur', 'error');
    }, [onSessionExpired, toast]);

    const refreshList = useCallback(async () =>
    {
        try { setList(await api.listPlaylists(aRef.current)); }
        catch (err) { await fail(err); }
    }, [fail]);

    const refreshDetail = useCallback(async (id: string) =>
    {
        try
        {
            const next = await api.getPlaylist(aRef.current, id);
            // Ne remplace l'état que si la version a changé (évite les rendus inutiles pendant la lecture)
            if (detailRef.current?.id !== id || detailRef.current.version !== next.version
                || detailRef.current.visibility !== next.visibility || detailRef.current.role !== next.role)
                setDetail(next);
        }
        catch (err)
        {
            if (err instanceof ApiError && err.status === 404)
            {
                setOpenId(null);
                setDetail(null);
                toast.showToast('Playlist introuvable ou devenue privée', 'error');
                return;
            }
            await fail(err);
        }
    }, [fail, toast]);

    useEffect(() => { void refreshList(); }, [refreshList]);

    // Suit les modifications des autres éditeurs
    useEffect(() =>
    {
        if (!openId)
            return undefined;
        void refreshDetail(openId);
        const t = setInterval(() => { void refreshDetail(openId); }, POLL_MS);
        return () => clearInterval(t);
    }, [openId, refreshDetail]);

    const stop = useCallback(() =>
    {
        playerRef.current?.remove();
        playerRef.current = null;
        setPlayingId(null);
    }, []);

    useEffect(() => stop, [stop]);

    // Lit une piste puis enchaîne sur la suivante dans l'ordre COURANT de la playlist (modifiable pendant la lecture)
    const play = useCallback(async (track: api.PlaylistTrack) =>
    {
        try
        {
            const fresh = await api.getMusicTrack(aRef.current, track.externalId);
            if (!fresh.previewUrl)
            {
                toast.showToast('Pas d\'extrait disponible pour ce titre', 'error');
                return;
            }
            playerRef.current?.remove();
            const player = createAudioPlayer({ uri: fresh.previewUrl });
            playerRef.current = player;
            setPlayingId(track.id);
            player.addListener('playbackStatusUpdate', (status) =>
            {
                if (!status.didJustFinish)
                    return;
                const tracks = detailRef.current?.tracks ?? [];
                const idx = tracks.findIndex((t) => t.id === track.id);
                // Si la piste a été supprimée entre-temps, on retombe sur sa position d'origine
                const next = idx >= 0 ? tracks[idx + 1] : tracks.find((t) => t.position >= track.position);
                if (next)
                    void play(next);
                else
                    stop();
            });
            player.play();
        }
        catch (err) { await fail(err); }
    }, [fail, stop, toast]);

    const run = async (fn: () => Promise<unknown>, after?: () => Promise<void>) =>
    {
        try
        {
            await fn();
            if (after)
                await after();
            if (openId)
                await refreshDetail(openId);
        }
        catch (err) { await fail(err); }
    };

    async function onCreate()
    {
        if (!newName.trim())
            return;
        await run(() => api.createPlaylist(a, newName.trim(), 'PRIVATE'), async () => { setNewName(''); await refreshList(); });
    }

    async function onSearch()
    {
        if (!query.trim())
            return;
        setSearching(true);
        try { setResults(await api.searchMusic(a, query)); }
        catch (err) { await fail(err); }
        finally { setSearching(false); }
    }

    async function onSearchUsers()
    {
        if (userQuery.trim().length < 2)
            return;
        try { setUserResults(await searchUsers(apiUrl, userQuery, tokens, onTokensRefreshed)); }
        catch (err) { await fail(err); }
    }

    if (openId && detail && detail.id === openId)
    {
        const d = detail;
        const canEdit = d.role === 'OWNER' || d.role === 'EDITOR';
        const isOwner = d.role === 'OWNER';
        return (
            <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent} keyboardShouldPersistTaps="handled">
                <View style={styles.settingsWrap}>
                    <View style={styles.sectionCard}>
                        <SimpleButton title="Mes playlists" icon="arrow-back" variant="ghost" compact
                            onPress={() => { stop(); setOpenId(null); setDetail(null); void refreshList(); }} />
                        <Text style={styles.title}>{d.name}</Text>
                        <Text style={styles.subtitle}>
                            {d.visibility === 'PUBLIC' ? 'Publique' : 'Privée'} · {d.role ? `Rôle : ${d.role}` : 'Lecture seule'} · v{d.version}
                        </Text>
                        {isOwner && (
                            <View style={styles.actionsWrap}>
                                <SimpleButton compact variant="outline" icon={d.visibility === 'PUBLIC' ? 'lock-closed' : 'globe-outline'}
                                    title={d.visibility === 'PUBLIC' ? 'Rendre privée' : 'Rendre publique'}
                                    onPress={() => void run(() => api.updatePlaylist(a, d.id, { visibility: d.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC' }))} />
                                <SimpleButton compact variant="danger" icon="trash-outline" title="Supprimer"
                                    onPress={() => void (async () =>
                                    {
                                        if (!(await confirm({ title: 'Supprimer la playlist ?', message: d.name, confirmLabel: 'Supprimer' })))
                                            return;
                                        stop();
                                        await run(() => api.deletePlaylist(a, d.id), async () => { setOpenId(null); setDetail(null); await refreshList(); });
                                    })()} />
                            </View>
                        )}
                    </View>

                    <View style={[styles.sectionCard, { marginTop: 16 }]}>
                        <Text style={styles.sectionTitle}>Pistes ({d.tracks.length})</Text>
                        {d.tracks.length === 0 && <Text style={styles.subtitle}>Aucune piste pour l'instant.</Text>}
                        {d.tracks.map((t, i) => (
                            <View key={t.id} style={styles.listRow}>
                                <View style={styles.listRowText}>
                                    <Text style={styles.listRowTitle}>{i + 1}. {t.title}</Text>
                                    <Text style={styles.listRowSub}>{t.artist ?? '—'} {formatDuration(t.durationSec)}</Text>
                                </View>
                                <View style={styles.rowActions}>
                                    <Pressable accessibilityLabel={playingId === t.id ? 'Stop' : 'Lecture'}
                                        onPress={() => (playingId === t.id ? stop() : void play(t))}>
                                        <Ionicons name={playingId === t.id ? 'stop-circle' : 'play-circle'} size={30} color={COLORS.accent} />
                                    </Pressable>
                                    {canEdit && (
                                        <>
                                            <Pressable accessibilityLabel="Monter" disabled={i === 0}
                                                onPress={() => void run(() => api.moveTrack(a, d.id, t.id, i - 1))}>
                                                <Ionicons name="chevron-up" size={22} color={i === 0 ? COLORS.textMuted : COLORS.text} />
                                            </Pressable>
                                            <Pressable accessibilityLabel="Descendre" disabled={i === d.tracks.length - 1}
                                                onPress={() => void run(() => api.moveTrack(a, d.id, t.id, i + 1))}>
                                                <Ionicons name="chevron-down" size={22} color={i === d.tracks.length - 1 ? COLORS.textMuted : COLORS.text} />
                                            </Pressable>
                                            <Pressable accessibilityLabel="Retirer"
                                                onPress={() => void run(() => api.removeTrack(a, d.id, t.id))}>
                                                <Ionicons name="close-circle-outline" size={24} color={COLORS.dangerText} />
                                            </Pressable>
                                        </>
                                    )}
                                </View>
                            </View>
                        ))}
                    </View>

                    {canEdit && (
                        <View style={[styles.sectionCard, { marginTop: 16 }]}>
                            <Text style={styles.sectionTitle}>Ajouter depuis Deezer</Text>
                            <Field label="Rechercher un titre" value={query} onChangeText={setQuery} autoCapitalize="none"
                                returnKeyType="go" onSubmitEditing={() => void onSearch()} maxLength={100} />
                            <SimpleButton title="Rechercher" icon="search" compact loading={searching} onPress={() => void onSearch()} />
                            {results.map((r) => (
                                <View key={r.externalId} style={styles.listRow}>
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle}>{r.title}</Text>
                                        <Text style={styles.listRowSub}>{r.artist ?? '—'} {formatDuration(r.durationSec)}</Text>
                                    </View>
                                    <Pressable accessibilityLabel="Ajouter" onPress={() => void run(() => api.addTrack(a, d.id, r))}>
                                        <Ionicons name="add-circle" size={30} color={COLORS.accent} />
                                    </Pressable>
                                </View>
                            ))}
                        </View>
                    )}

                    {isOwner && (
                        <View style={[styles.sectionCard, { marginTop: 16 }]}>
                            <Text style={styles.sectionTitle}>Collaborateurs</Text>
                            {d.collaborators.map((c) => (
                                <View key={c.userId} style={styles.listRow}>
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle}>{c.userId.slice(0, 8)}…</Text>
                                        <Text style={styles.listRowSub}>{c.role === 'EDITOR' ? 'Peut éditer' : 'Lecture seule'}</Text>
                                    </View>
                                    <View style={styles.rowActions}>
                                        <SimpleButton compact variant="outline" title={c.role === 'EDITOR' ? 'Lecture seule' : 'Éditeur'}
                                            onPress={() => void run(() => api.setCollaborator(a, d.id, c.userId, c.role === 'EDITOR' ? 'VIEWER' : 'EDITOR'))} />
                                        <SimpleButton compact variant="danger" title="Retirer"
                                            onPress={() => void run(() => api.removeCollaborator(a, d.id, c.userId))} />
                                    </View>
                                </View>
                            ))}
                            <Field label="Inviter un utilisateur" value={userQuery} onChangeText={setUserQuery} autoCapitalize="none"
                                returnKeyType="go" onSubmitEditing={() => void onSearchUsers()} maxLength={50} />
                            <SimpleButton title="Chercher" icon="person-add-outline" compact variant="outline" onPress={() => void onSearchUsers()} />
                            {userResults.map((u) => (
                                <View key={u.id} style={styles.listRow}>
                                    <Text style={styles.listRowTitle}>{u.displayName ?? u.username}</Text>
                                    <View style={styles.rowActions}>
                                        <SimpleButton compact title="Éditeur"
                                            onPress={() => void run(() => api.setCollaborator(a, d.id, u.id, 'EDITOR'), async () => setUserResults([]))} />
                                        <SimpleButton compact variant="outline" title="Lecteur"
                                            onPress={() => void run(() => api.setCollaborator(a, d.id, u.id, 'VIEWER'), async () => setUserResults([]))} />
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}
                </View>
            </ScrollView>
        );
    }

    return (
        <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.settingsWrap}>
                <View style={styles.sectionCard}>
                    <Text style={styles.title}>Playlists</Text>
                    <Field label="Nouvelle playlist" value={newName} onChangeText={setNewName} maxLength={100}
                        returnKeyType="go" onSubmitEditing={() => void onCreate()} />
                    <SimpleButton title="Créer" icon="add" compact onPress={() => void onCreate()} />
                </View>
                <View style={[styles.sectionCard, { marginTop: 16 }]}>
                    {list === null && <ActivityIndicator color={COLORS.accent} />}
                    {list?.length === 0 && <Text style={styles.subtitle}>Aucune playlist pour l'instant.</Text>}
                    {list?.map((p) => (
                        <Pressable key={p.id} style={styles.listRow} onPress={() => { setDetail(null); setOpenId(p.id); }}>
                            <View style={styles.listRowText}>
                                <Text style={styles.listRowTitle}>{p.name}</Text>
                                <Text style={styles.listRowSub}>{p.visibility === 'PUBLIC' ? 'Publique' : 'Privée'}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
                        </Pressable>
                    ))}
                </View>
            </View>
        </ScrollView>
    );
}

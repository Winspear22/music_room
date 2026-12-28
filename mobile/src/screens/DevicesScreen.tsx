import { Ionicons } from '@expo/vector-icons';
import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import * as Device from 'expo-device';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { ApiError, authRequest, type TokenPair } from '../api/client';
import * as dl from '../api/delegation';
import { loadFriendsOverview, type PublicProfile } from '../api/friends';
import { getMusicTrack, listPlaylists, type Api, type PlaylistSummary } from '../api/playlists';
import { loadThisDeviceId, saveThisDeviceId } from '../api/storage';
import { SimpleButton } from '../components/SimpleButton';
import { useToast } from '../components/ToastProvider';
import { COLORS, styles } from '../styles/styles';

interface Props
{
    apiUrl: string;
    tokens: TokenPair;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
    onSessionExpired: () => Promise<void>;
}

const POLL_MS = 2000;

export function DevicesScreen({ apiUrl, tokens, onTokensRefreshed, onSessionExpired }: Props)
{
    const toast = useToast();
    const a: Api = { apiUrl, tokens, onTokensRefreshed };
    const aRef = useRef(a);
    aRef.current = a;

    const [me, setMe] = useState<string | null>(null);
    const [thisDeviceId, setThisDeviceId] = useState<string | null>(null);
    const [devices, setDevices] = useState<dl.DeviceInfo[]>([]);
    const [friends, setFriends] = useState<PublicProfile[]>([]);
    const [deleg, setDeleg] = useState<dl.Delegations>({ granted: [], received: [] });
    const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
    // Dont je pilote le lecteur : moi-même ou un ami qui m'a délégué
    const [target, setTarget] = useState<string | null>(null);
    const [player, setPlayer] = useState<dl.PlayerView | null>(null);

    const audio = useRef<AudioPlayer | null>(null);
    const playingKey = useRef<string>('');

    const fail = useCallback(async (err: unknown) =>
    {
        if (err instanceof ApiError && err.status === 401)
        {
            await onSessionExpired();
            return;
        }
        toast.showToast(err instanceof Error ? err.message : 'Erreur', 'error');
    }, [onSessionExpired, toast]);

    const reload = useCallback(async () =>
    {
        try
        {
            const [d, dg, ov, pl] = await Promise.all([
                dl.listDevices(aRef.current),
                dl.listDelegations(aRef.current),
                loadFriendsOverview(aRef.current.apiUrl, aRef.current.tokens, aRef.current.onTokensRefreshed),
                listPlaylists(aRef.current),
            ]);
            setDevices(d);
            setDeleg(dg);
            setFriends(ov.friends);
            setPlaylists(pl);
        }
        catch (err) { await fail(err); }
    }, [fail]);

    useEffect(() =>
    {
        void (async () =>
        {
            try
            {
                const profile = await authRequest<{ id: string }>(apiUrl, '/users/me', tokens, onTokensRefreshed);
                setMe(profile.id);
                setTarget((t) => t ?? profile.id);
                setThisDeviceId(await loadThisDeviceId(profile.id));
            }
            catch (err) { await fail(err); }
        })();
        void reload();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Suit l'état du lecteur piloté (poll)
    useEffect(() =>
    {
        if (!target)
            return undefined;
        const tick = async () =>
        {
            try { setPlayer(await dl.getPlayer(aRef.current, target)); }
            catch (err) { await fail(err); }
        };
        void tick();
        const t = setInterval(() => { void tick(); }, POLL_MS);
        return () => clearInterval(t);
    }, [target, fail]);

    // Cet appareil joue le son seulement s'il est l'appareil actif de la session
    useEffect(() =>
    {
        const shouldPlay = !!player && !!thisDeviceId && player.activeDeviceId === thisDeviceId
            && player.status === 'PLAYING' && !!player.currentTrack;
        if (!shouldPlay || !player?.currentTrack)
        {
            audio.current?.pause();
            return;
        }
        const track = player.currentTrack;
        const key = `${player.playlistId}:${track.id}`;
        if (playingKey.current === key && audio.current)
        {
            audio.current.play();
            return;
        }
        playingKey.current = key;
        void (async () =>
        {
            try
            {
                const fresh = await getMusicTrack(aRef.current, track.externalId);
                if (!fresh.previewUrl)
                    return;
                audio.current?.remove();
                const p = createAudioPlayer({ uri: fresh.previewUrl });
                audio.current = p;
                await p.seekTo(player.positionMs / 1000);
                p.play();
            }
            catch (err) { await fail(err); }
        })();
    }, [player, thisDeviceId, fail]);

    useEffect(() => () => { audio.current?.remove(); audio.current = null; }, []);

    async function act(fn: () => Promise<unknown>, reloadAfter = true)
    {
        try
        {
            await fn();
            if (reloadAfter)
                await reload();
        }
        catch (err) { await fail(err); }
    }

    async function registerThis()
    {
        if (!me)
            return;
        const name = [Device.brand, Device.modelName].filter(Boolean).join(' ') || `${Platform.OS} device`;
        await act(async () =>
        {
            const d = await dl.registerDevice(a, name, Platform.OS);
            await saveThisDeviceId(me, d.id);
            setThisDeviceId(d.id);
        });
    }

    async function command(cmd: dl.PlayerCommand)
    {
        if (!target)
            return;
        try { setPlayer(await dl.sendCommand(a, target, cmd)); }
        catch (err) { await fail(err); }
    }

    const nameOf = (id: string) => friends.find((f) => f.id === id)?.displayName
        ?? friends.find((f) => f.id === id)?.username ?? `${id.slice(0, 8)}…`;
    const grantedIds = new Set(deleg.granted.map((g) => g.userId));
    const controllable = [...(me ? [me] : []), ...deleg.received.map((r) => r.userId)];
    const isSelf = target === me;

    return (
        <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.settingsWrap}>
                <View style={styles.sectionCard}>
                    <Text style={styles.title}>Mes appareils</Text>
                    {devices.map((d) => (
                        <View key={d.id} style={styles.listRow}>
                            <View style={styles.listRowText}>
                                <Text style={styles.listRowTitle}>{d.name}{d.id === thisDeviceId ? ' (cet appareil)' : ''}</Text>
                                <Text style={styles.listRowSub}>{d.platform}</Text>
                            </View>
                            <SimpleButton compact variant="danger" title="Délier" onPress={() => void act(() => dl.removeDevice(a, d.id))} />
                        </View>
                    ))}
                    {!thisDeviceId && <SimpleButton title="Lier cet appareil" icon="phone-portrait-outline" compact onPress={() => void registerThis()} />}
                </View>

                <View style={[styles.sectionCard, { marginTop: 16 }]}>
                    <Text style={styles.sectionTitle}>Déléguer mon lecteur à un ami</Text>
                    <Text style={styles.subtitle}>Un ami délégué peut piloter ma lecture et la diffuser sur ses appareils.</Text>
                    {friends.length === 0 && <Text style={styles.subtitle}>Ajoute d'abord des amis.</Text>}
                    {friends.map((f) => (
                        <View key={f.id} style={styles.listRow}>
                            <Text style={styles.listRowTitle}>{f.displayName ?? f.username}</Text>
                            {grantedIds.has(f.id)
                                ? <SimpleButton compact variant="danger" title="Retirer" onPress={() => me && void act(() => dl.revokeDelegation(a, me, f.id))} />
                                : <SimpleButton compact title="Déléguer" onPress={() => void act(() => dl.grantDelegation(a, f.id))} />}
                        </View>
                    ))}
                </View>

                <View style={[styles.sectionCard, { marginTop: 16 }]}>
                    <Text style={styles.sectionTitle}>Télécommande</Text>
                    <View style={styles.actionsWrap}>
                        {controllable.map((id) => (
                            <SimpleButton key={id} compact variant={id === target ? 'primary' : 'outline'}
                                title={id === me ? 'Mon lecteur' : `Lecteur de ${nameOf(id)}`} onPress={() => setTarget(id)} />
                        ))}
                    </View>
                    {player && (
                        <>
                            <Text style={[styles.listRowTitle, { marginTop: 12 }]}>
                                {player.currentTrack ? `${player.currentTrack.title} — ${player.currentTrack.artist ?? ''}` : 'Rien en lecture'}
                            </Text>
                            <Text style={styles.listRowSub}>
                                {player.status === 'PLAYING' ? 'Lecture' : 'Pause'} · piste {player.trackCount ? player.trackIndex + 1 : 0}/{player.trackCount}
                                {' · '}sortie : {player.devices.find((d) => d.id === player.activeDeviceId)?.name ?? 'aucun appareil'}
                            </Text>
                            <View style={[styles.rowActions, { marginTop: 8 }]}>
                                <Pressable accessibilityLabel="Précédent" onPress={() => void command({ action: 'PREVIOUS' })}>
                                    <Ionicons name="play-skip-back" size={28} color={COLORS.text} />
                                </Pressable>
                                <Pressable accessibilityLabel={player.status === 'PLAYING' ? 'Pause' : 'Lecture'}
                                    onPress={() => void command({ action: player.status === 'PLAYING' ? 'PAUSE' : 'PLAY' })}>
                                    <Ionicons name={player.status === 'PLAYING' ? 'pause-circle' : 'play-circle'} size={40} color={COLORS.accent} />
                                </Pressable>
                                <Pressable accessibilityLabel="Suivant" onPress={() => void command({ action: 'NEXT' })}>
                                    <Ionicons name="play-skip-forward" size={28} color={COLORS.text} />
                                </Pressable>
                            </View>

                            <Text style={[styles.sectionSub, { marginTop: 12 }]}>Jouer sur :</Text>
                            <View style={styles.actionsWrap}>
                                {player.devices.map((d) => (
                                    <SimpleButton key={d.id} compact variant={d.id === player.activeDeviceId ? 'primary' : 'outline'}
                                        title={`${d.name}${d.ownerId !== target ? ` (${nameOf(d.ownerId)})` : ''}`}
                                        onPress={() => void command({ action: 'SET_DEVICE', deviceId: d.id })} />
                                ))}
                            </View>

                            {isSelf && (
                                <>
                                    <Text style={[styles.sectionSub, { marginTop: 12 }]}>Playlist à lire :</Text>
                                    <View style={styles.actionsWrap}>
                                        {playlists.map((p) => (
                                            <SimpleButton key={p.id} compact variant={p.id === player.playlistId ? 'primary' : 'outline'}
                                                title={p.name} onPress={() => void command({ action: 'LOAD', playlistId: p.id })} />
                                        ))}
                                    </View>
                                </>
                            )}
                        </>
                    )}
                </View>
            </View>
        </ScrollView>
    );
}

import { Ionicons } from '@expo/vector-icons';
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { controlSpotifyPlayback, getActiveSpotifyToken, subscribeSpotifyToken, type SpotifyTrack } from './session';

interface CurrentTrack { name?: string; uri?: string; artists?: { name: string }[]; album?: { images?: { url: string }[] } }
interface PlaybackState { paused: boolean; track_window?: { current_track?: CurrentTrack } }
interface WebPlayer {
    addListener(event: string, callback: (value: unknown) => void): boolean;
    connect(): Promise<boolean>; disconnect(): void; togglePlay(): Promise<void>;
    previousTrack(): Promise<void>; nextTrack(): Promise<void>; activateElement(): Promise<void>;
}
interface SpotifyWindow extends Window {
    Spotify?: { Player: new (options: { name: string; getOAuthToken: (callback: (token: string) => void) => void; volume: number }) => WebPlayer };
    onSpotifyWebPlaybackSDKReady?: () => void;
}
interface PlayerContextValue {
    token: string | null; ready: boolean; playback: PlaybackState | null; error: string;
    play: (playlistId: string, track: SpotifyTrack) => Promise<void>;
    control: (action: 'previous' | 'toggle' | 'next') => Promise<void>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
export function useSpotifyPlayer(): PlayerContextValue {
    const value = useContext(PlayerContext);
    if (!value) throw new Error('SpotifyPlayerProvider is missing');
    return value;
}

let sdkPromise: Promise<void> | null = null;
function loadSpotifySdk(): Promise<void> {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise<void>((resolve, reject) => {
        const browser = window as SpotifyWindow;
        if (browser.Spotify) { resolve(); return; }
        const previous = browser.onSpotifyWebPlaybackSDKReady;
        const script = document.createElement('script');
        const timeout = setTimeout(() => { script.remove(); reject(new Error('Le lecteur Spotify ne répond pas.')); }, 20000);
        browser.onSpotifyWebPlaybackSDKReady = () => { clearTimeout(timeout); previous?.(); resolve(); };
        script.src = 'https://sdk.scdn.co/spotify-player.js';
        script.async = true;
        script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error('Impossible de charger le lecteur Spotify.')); };
        document.head.appendChild(script);
    }).catch(err => { sdkPromise = null; throw err; });
    return sdkPromise;
}

export function SpotifyPlayerProvider({ children }: { children: ReactNode }) {
    const token = useSyncExternalStore(subscribeSpotifyToken, getActiveSpotifyToken, () => null);
    const playerRef = useRef<WebPlayer | null>(null);
    const deviceRef = useRef<string | null>(null);
    const [ready, setReady] = useState(false);
    const [playback, setPlayback] = useState<PlaybackState | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        return () => { setReady(false); setPlayback(null); setError(''); };
    }, [token]);

    useEffect(() => {
        if (!token || Platform.OS !== 'web') return;
        let cancelled = false;
        let player: WebPlayer | null = null;
        void loadSpotifySdk().then(async () => {
            if (cancelled) return;
            const sdk = (window as SpotifyWindow).Spotify;
            if (!sdk) throw new Error('Lecteur Spotify indisponible.');
            player = new sdk.Player({ name: 'Music Room', getOAuthToken: callback => callback(token), volume: 0.8 });
            playerRef.current = player;
            player.addListener('ready', value => { const device = (value as { device_id?: string })?.device_id; if (!cancelled && device) { deviceRef.current = device; setReady(true); } });
            player.addListener('not_ready', () => { if (!cancelled) { deviceRef.current = null; setReady(false); } });
            player.addListener('player_state_changed', value => { if (!cancelled) setPlayback(value as PlaybackState | null); });
            player.addListener('autoplay_failed', () => { if (!cancelled) setError('Le navigateur bloque la lecture. Appuie à nouveau sur lecture.'); });
            for (const event of ['initialization_error', 'authentication_error', 'account_error', 'playback_error'])
                player.addListener(event, () => { if (!cancelled) setError('Lecteur indisponible : vérifie Spotify Premium et les autorisations.'); });
            if (!(await player.connect())) throw new Error('Connexion au lecteur Spotify impossible.');
        }).catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : 'Lecteur indisponible.'); });
        return () => { cancelled = true; player?.disconnect(); playerRef.current = null; deviceRef.current = null; };
    }, [token]);

    useEffect(() => {
        if (!token || Platform.OS === 'web') return;
        let cancelled = false;
        async function refresh() {
            try {
                const response = await fetch('https://api.spotify.com/v1/me/player', { headers: { Authorization: `Bearer ${token}` } });
                if (!response.ok || response.status === 204) return;
                const data = await response.json() as { is_playing?: boolean; item?: CurrentTrack | null };
                if (!cancelled && data.item && typeof data.is_playing === 'boolean')
                    setPlayback({ paused: !data.is_playing, track_window: { current_track: data.item } });
            } catch { /* Spotify Connect may be offline. */ }
        }
        void refresh();
        const interval = setInterval(() => void refresh(), 5000);
        return () => { cancelled = true; clearInterval(interval); };
    }, [token]);

    async function play(playlistId: string, track: SpotifyTrack) {
        if (!token) return;
        setError('');
        try {
            const body = { context_uri: `spotify:playlist:${playlistId}`, offset: { uri: `spotify:track:${track.id}` } };
            if (Platform.OS === 'web') {
                const player = playerRef.current;
                const device = deviceRef.current;
                if (!player || !device) throw new Error('Le lecteur démarre, réessaie dans un instant.');
                await player.activateElement();
                await controlSpotifyPlayback(token, `play?device_id=${encodeURIComponent(device)}`, 'PUT', body);
            } else {
                await controlSpotifyPlayback(token, 'play', 'PUT', body);
                setPlayback({ paused: false, track_window: { current_track: { name: track.name, artists: [{ name: track.artist }], uri: `spotify:track:${track.id}` } } });
            }
        } catch (err) { setError(err instanceof Error ? err.message : 'Lecture impossible.'); }
    }

    async function control(action: 'previous' | 'toggle' | 'next') {
        if (!token) return;
        setError('');
        try {
            if (Platform.OS === 'web') {
                if (!playerRef.current) throw new Error('Lecteur Spotify indisponible.');
                if (action === 'toggle') await playerRef.current.togglePlay();
                else if (action === 'previous') await playerRef.current.previousTrack();
                else await playerRef.current.nextTrack();
            } else if (action === 'toggle') {
                await controlSpotifyPlayback(token, playback?.paused === false ? 'pause' : 'play', 'PUT');
                setPlayback(previous => previous ? { ...previous, paused: !previous.paused } : previous);
            } else await controlSpotifyPlayback(token, action, 'POST');
        } catch (err) { setError(err instanceof Error ? err.message : 'Commande impossible.'); }
    }

    return <PlayerContext.Provider value={{ token, ready: Platform.OS === 'web' ? ready : true, playback, error, play, control }}>{children}</PlayerContext.Provider>;
}

export function SpotifyPlayerBar() {
    const { token, ready, playback, error, control } = useSpotifyPlayer();
    if (!token) return null;
    const current = playback?.track_window?.current_track;
    const imageUrl = current?.album?.images?.find(image => /^https:\/\/i\.scdn\.co\//.test(image.url))?.url;
    const trackId = /^spotify:track:([a-zA-Z0-9]+)$/.exec(current?.uri ?? '')?.[1];
    return <View style={bar.outer}>
        {!!error && <Text accessibilityRole="alert" numberOfLines={2} style={bar.error}>{error}</Text>}
        <View style={bar.row}>
            <View style={bar.art}>{imageUrl ? <Image source={{ uri: imageUrl }} style={bar.image} /> : <Ionicons name="musical-note" size={19} color="#b9aecb" />}</View>
            <View style={bar.info}>
                <Text numberOfLines={1} style={bar.title}>{current?.name ?? (ready ? 'Choisis un morceau' : 'Connexion à Spotify…')}</Text>
                <Text numberOfLines={1} style={bar.subtitle}>{current?.artists?.map(artist => artist.name).join(', ') || 'Spotify Premium'}</Text>
                {trackId ? <Pressable onPress={() => void Linking.openURL(`https://open.spotify.com/track/${trackId}`)} accessibilityRole="link" accessibilityLabel="Ouvrir le morceau dans Spotify"><Text style={bar.brand}>Spotify ↗</Text></Pressable> : <Text style={bar.brand}>Spotify</Text>}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Morceau précédent" onPress={() => void control('previous')} hitSlop={8} style={bar.icon}><Ionicons name="play-skip-back" size={21} color="#fff" /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={playback?.paused === false ? 'Pause' : 'Lecture'} onPress={() => void control('toggle')} hitSlop={8} style={bar.play}><Ionicons name={playback?.paused === false ? 'pause' : 'play'} size={19} color="#171124" /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Morceau suivant" onPress={() => void control('next')} hitSlop={8} style={bar.icon}><Ionicons name="play-skip-forward" size={21} color="#fff" /></Pressable>
        </View>
    </View>;
}

const bar = StyleSheet.create({
    outer: { backgroundColor: '#241a34', borderTopWidth: 1, borderTopColor: '#524464', paddingHorizontal: 12, paddingVertical: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 900, width: '100%', alignSelf: 'center' },
    art: { width: 42, height: 42, borderRadius: 6, backgroundColor: '#3e3150', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    image: { width: 42, height: 42 },
    info: { flex: 1, minWidth: 0 }, title: { color: '#fff', fontSize: 13, fontWeight: '700' },
    subtitle: { color: '#c4b8d2', fontSize: 11 }, brand: { color: '#a9dfb9', fontSize: 10, fontWeight: '600' },
    icon: { width: 32, height: 38, alignItems: 'center', justifyContent: 'center' },
    play: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
    error: { color: '#ffb1b1', fontSize: 11, maxWidth: 900, width: '100%', alignSelf: 'center', marginBottom: 4 },
});

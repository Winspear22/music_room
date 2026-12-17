import { useEffect, useState } from 'react';
import { Linking, Text, TextInput, View } from 'react-native';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';
import { useSpotifyPlayer } from './SpotifyPlayer';
import { addSpotifyTrack, completeSpotifyWebCallback, connectSpotify, createCollaborativePlaylist, getActiveSpotifyToken, getSpotifyPlaylists, getSpotifyPlaylistTracks, searchSpotifyTracks, setActiveSpotifyToken, type SpotifyPlaylist, type SpotifyTrack } from './session';

export function SpotifyPlaylists()
{
    const [accessToken, setAccessToken] = useState<string | null>(getActiveSpotifyToken);
    const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [name, setName] = useState('');
    const [selected, setSelected] = useState<SpotifyPlaylist | null>(null);
    const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SpotifyTrack[]>([]);
    const player = useSpotifyPlayer();

    useEffect(() => {
        let mounted = true;
        completeSpotifyWebCallback().then(token => {
            if (mounted && token) { setActiveSpotifyToken(token); setAccessToken(token); }
        }).catch(err => { if (mounted) setError(err instanceof Error ? err.message : 'Connexion Spotify impossible.'); });
        return () => { mounted = false; };
    }, []);

    useEffect(() => {
        if (!accessToken) return;
        let mounted = true;
        getSpotifyPlaylists(accessToken).then(items => {
            if (mounted) setPlaylists(items);
        }).catch(err => {
            if (mounted) setError(err instanceof Error ? err.message : 'Chargement impossible.');
        }).finally(() => { if (mounted) setBusy(false); });
        return () => { mounted = false; };
    }, [accessToken]);

    async function connect()
    {
        setError('');
        setBusy(true);
        try { const token = await connectSpotify(); if (token) { setActiveSpotifyToken(token); setAccessToken(token); } }
        catch (err) { setError(err instanceof Error ? err.message : 'Connexion Spotify impossible.'); }
        finally { setBusy(false); }
    }

    async function openPlaylist(playlist: SpotifyPlaylist)
    {
        if (!accessToken) return;
        setSelected(playlist); setTracks([]); setResults([]); setError(''); setNotice(''); setBusy(true);
        try { setTracks(await getSpotifyPlaylistTracks(accessToken, playlist.id)); }
        catch (err) { setError(err instanceof Error ? err.message : 'Chargement impossible.'); }
        finally { setBusy(false); }
    }

    async function search()
    {
        if (!accessToken) return;
        setError(''); setNotice(''); setBusy(true);
        try { setResults(await searchSpotifyTracks(accessToken, query)); }
        catch (err) { setError(err instanceof Error ? err.message : 'Recherche impossible.'); }
        finally { setBusy(false); }
    }

    async function addTrack(track: SpotifyTrack)
    {
        if (!accessToken || !selected) return;
        setError(''); setNotice(''); setBusy(true);
        try {
            await addSpotifyTrack(accessToken, selected.id, track.id);
            setNotice(`${track.name} a été ajouté à la playlist.`);
            try { setTracks(await getSpotifyPlaylistTracks(accessToken, selected.id)); }
            catch { setError('Morceau ajouté, mais actualisation impossible.'); }
        } catch (err) { setError(err instanceof Error ? err.message : 'Ajout impossible.'); }
        finally { setBusy(false); }
    }

    async function create()
    {
        if (!accessToken) return;
        setBusy(true);
        setError('');
        setNotice('');
        try {
            await createCollaborativePlaylist(accessToken, name);
            setName('');
            setNotice('Playlist créée sur Spotify. Invite les participants depuis Spotify.');
            try { setPlaylists(await getSpotifyPlaylists(accessToken)); }
            catch { setError('La playlist a été créée, mais la liste n’a pas pu être actualisée.'); }
        } catch (err) { setError(err instanceof Error ? err.message : 'Création impossible.'); }
        finally { setBusy(false); }
    }

    return (
        <View style={styles.settingsWrap}>
            <View style={styles.sectionCard}>
                <Text style={styles.title}>Playlists Spotify</Text>
                <Text style={styles.listRowSub}>
                    Connecte ton compte pour retrouver tes playlists, y compris les playlists collaboratives auxquelles tu as accès.
                </Text>
                {!!error && <Text accessibilityRole="alert" style={{ color: '#ff8b8b', marginVertical: 10 }}>{error}</Text>}
                {!!notice && <Text style={{ color: '#a4e8ac', marginVertical: 10 }}>{notice}</Text>}
                {!accessToken ? (
                    <SimpleButton title="Connecter Spotify" icon="musical-notes-outline" loading={busy} onPress={() => void connect()} />
                ) : (
                    <>
                        {selected ? (
                            <>
                                <SimpleButton title="Retour aux playlists" variant="ghost" onPress={() => setSelected(null)} />
                                <Text style={styles.listRowTitle}>{selected.name}</Text>
                                <Text style={styles.listRowSub}>Les 100 premiers morceaux. Actualise pour voir les ajouts des participants.</Text>
                                <SimpleButton title="Actualiser" variant="outline" loading={busy} onPress={() => void openPlaylist(selected)} />
                                <SimpleButton title="Ouvrir dans Spotify" variant="outline" onPress={() => void Linking.openURL(`https://open.spotify.com/playlist/${selected.id}`).catch(() => setError('Impossible d’ouvrir Spotify.'))} />
                                {tracks.map((track, index) => <View key={`${track.id}-${index}`} style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 5 }}>
                                    <View style={{ flex: 1 }}>
                                        <Text numberOfLines={1} style={styles.listRowTitle}>{track.name}</Text>
                                        <Text numberOfLines={1} style={styles.listRowSub}>{track.artist}</Text>
                                    </View>
                                    <SimpleButton title="Écouter" compact variant="ghost" icon="play" disabled={!player.ready} onPress={() => void player.play(selected.id, track)} />
                                </View>)}
                                {!busy && tracks.length === 0 && <Text style={styles.listRowSub}>Aucun morceau accessible.</Text>}
                                {selected.collaborative && <>
                                    <TextInput value={query} onChangeText={setQuery} placeholder="Rechercher un morceau" placeholderTextColor="#999" maxLength={100} accessibilityLabel="Rechercher un morceau" style={{ color: '#fff', borderColor: '#777', borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 12, marginBottom: 8 }} />
                                    <SimpleButton title="Rechercher" disabled={!query.trim()} loading={busy} onPress={() => void search()} />
                                    {results.map(track => <View key={track.id} style={{ marginVertical: 8 }}>
                                        <Text style={styles.listRowTitle}>{track.name}</Text>
                                        <Text style={styles.listRowSub}>{track.artist}</Text>
                                        <SimpleButton title="Ajouter à la playlist" compact variant="outline" disabled={busy} onPress={() => void addTrack(track)} />
                                    </View>)}
                                </>}
                            </>
                        ) : <>
                        <TextInput value={name} onChangeText={setName} placeholder="Nom de la playlist collaborative" placeholderTextColor="#999" maxLength={100} accessibilityLabel="Nom de la playlist collaborative" style={{ color: '#fff', borderColor: '#777', borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 12, marginBottom: 8 }} />
                        <SimpleButton title="Créer une playlist collaborative" loading={busy} disabled={!name.trim()} onPress={() => void create()} />
                        <Text style={[styles.listRowSub, { marginTop: 8 }]}>Invite les autres participants depuis Spotify : leurs comptes doivent avoir accès à la playlist.</Text>
                        <Text style={[styles.listRowSub, { marginVertical: 12 }]}>Les 50 premières playlists sont affichées.</Text>
                        {playlists.map(playlist => (
                            <View key={playlist.id} style={{ marginBottom: 12 }}>
                                <Text style={styles.listRowTitle}>{playlist.name}</Text>
                                <Text style={styles.listRowSub}>{playlist.collaborative ? 'Collaborative · ' : ''}{playlist.owner.display_name ?? 'Spotify'}</Text>
                                <SimpleButton title="Voir les morceaux" variant="outline" compact disabled={busy} onPress={() => void openPlaylist(playlist)} />
                                <SimpleButton title="Ouvrir dans Spotify" variant="outline" compact onPress={() => void Linking.openURL(`https://open.spotify.com/playlist/${playlist.id}`).catch(() => setError('Impossible d’ouvrir Spotify.'))} />
                            </View>
                        ))}
                        {!busy && playlists.length === 0 && <Text style={styles.listRowSub}>Aucune playlist accessible.</Text>}
                        </>}
                        <SimpleButton title="Déconnecter Spotify" variant="ghost" onPress={() => { setActiveSpotifyToken(null); setAccessToken(null); setSelected(null); setPlaylists([]); setError(''); setNotice(''); }} />
                    </>
                )}
                <Text style={[styles.listRowSub, { marginTop: 16 }]}>Chaque participant se connecte avec son propre compte et doit être invité à la playlist.</Text>
            </View>
        </View>
    );
}

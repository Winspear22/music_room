/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   HomeScreen.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:56:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { ChibiIcon, type ChibiIconName } from '../components/ChibiIcon';
import { SimpleButton } from '../components/SimpleButton';
import { UserAvatar } from '../components/UserAvatar';
import { COLORS, styles } from '../styles/styles';

type UpcomingTab = 'rooms' | 'playlists' | 'devices' | 'friends';

interface HomeUserSummary
{
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
}

interface HomeScreenProps
{
    isAuthenticated: boolean;
    currentUser: HomeUserSummary | null;
    friendsCount: number;
    incomingCount: number;
    onGoLogin: () => void;
    onGoRegister: () => void;
    onGoProfile: () => void;
    onOpenTab: (tab: UpcomingTab) => void;
}

const FEATURES: Array<{
    tab: UpcomingTab;
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    desc: string;
    ready: boolean;
}> = [
    {
        tab: 'friends',
        icon: 'people-outline',
        title: 'Amis & Profils',
        desc: 'Recherche en direct, demandes, blocage mutuel et profils par visibilité',
        ready: true,
    },
    {
        tab: 'rooms',
        icon: 'radio-outline',
        title: 'Salles & Votes live',
        desc: 'Événements musicaux et votes en temps réel pour le prochain morceau',
        ready: false,
    },
    {
        tab: 'playlists',
        icon: 'musical-notes-outline',
        title: 'Playlists collaboratives',
        desc: 'Co-édition de playlists avec droits, visibilité publique ou privée et recherche Deezer',
        ready: true,
    },
    {
        tab: 'devices',
        icon: 'phone-portrait-outline',
        title: 'Appareils & Délégation',
        desc: 'Lie tes appareils et laisse un ami piloter ta lecture sur ses enceintes',
        ready: true,
    },
];

export function HomeScreen({
    isAuthenticated,
    currentUser,
    friendsCount,
    incomingCount,
    onGoLogin,
    onGoRegister,
    onGoProfile,
    onOpenTab,
}: HomeScreenProps)
{
    let greeting = 'La musique se vote en direct.';
    let subtitle = 'Crée ton espace, invite tes amis et prépare les sessions collaboratives sur mobile comme sur ordinateur.';
    if (isAuthenticated)
    {
        const display = currentUser?.displayName || currentUser?.username || '';
        greeting = 'Prêt pour une session ?';
        if (display)
            greeting = `Salut ${display}, prêt pour une session ?`;
        subtitle = 'Retrouve ton crew, gère tes goûts musicaux et connecte tes comptes pour les sessions live.';
    }

    let pendingValueColor = COLORS.text;
    if (incomingCount > 0)
        pendingValueColor = COLORS.accent;

    return (
        <View style={styles.settingsWrap}>
            <View style={styles.sectionCard}>
                <View style={styles.heroBadge}>
                    <Ionicons name="sparkles" size={13} color={COLORS.accent} />
                    <Text style={styles.heroBadgeText}>MUSIC ROOM · STUDIO LIVE</Text>
                </View>

                {isAuthenticated && currentUser && (
                    <View style={[styles.profileHeader, { marginBottom: 14 }]}>
                        <UserAvatar
                            username={currentUser.username}
                            displayName={currentUser.displayName}
                            avatarUrl={currentUser.avatarUrl}
                            size="md"
                        />
                        <View style={styles.profileMeta}>
                            <Text style={[styles.title, { marginBottom: 2 }]}>{greeting}</Text>
                            <Text style={styles.profileHandle}>@{currentUser.username}</Text>
                        </View>
                    </View>
                )}

                {(!isAuthenticated || !currentUser) && (
                    <Text style={styles.title}>{greeting}</Text>
                )}

                <Text style={[styles.subtitle, { color: COLORS.textSecondary, marginBottom: 16 }]}>
                    {subtitle}
                </Text>

                {isAuthenticated && (
                    <View style={styles.statsRow}>
                        <Pressable onPress={() => onOpenTab('friends')} style={styles.statCard}>
                            <Text style={styles.statValue}>{friendsCount}</Text>
                            <Text style={styles.statLabel}>Amis connectés</Text>
                        </Pressable>
                        <Pressable onPress={() => onOpenTab('friends')} style={styles.statCard}>
                            <Text style={[styles.statValue, { color: pendingValueColor }]}>
                                {incomingCount}
                            </Text>
                            <Text style={styles.statLabel}>Demandes en attente</Text>
                        </Pressable>
                    </View>
                )}

                <View style={styles.actionsWrap}>
                    {!isAuthenticated && (
                        <>
                            <SimpleButton
                                title="Se connecter"
                                icon="log-in-outline"
                                onPress={onGoLogin}
                                compact
                            />
                            <SimpleButton
                                title="Créer un compte"
                                icon="person-add-outline"
                                onPress={onGoRegister}
                                variant="outline"
                                compact
                            />
                        </>
                    )}
                    {isAuthenticated && (
                        <>
                            <SimpleButton
                                title="Mes amis"
                                icon="people-outline"
                                onPress={() => onOpenTab('friends')}
                                compact
                            />
                            <SimpleButton
                                title="Mon profil"
                                icon="person-outline"
                                onPress={onGoProfile}
                                variant="outline"
                                compact
                            />
                        </>
                    )}
                </View>
            </View>

            <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionTitleRow}>
                        <Ionicons name="compass-outline" size={18} color={COLORS.accent} />
                        <Text style={styles.sectionTitle}>Explorer Music Room</Text>
                    </View>
                </View>
                <Text style={styles.sectionSub}>
                    Accède aux espaces prêts dès maintenant ou découvre les prochains modules live.
                </Text>

                {FEATURES.map((item) =>
                {
                    let pillText = 'Bientôt';
                    let pillBg = COLORS.surfaceSubtle;
                    let pillBorder = COLORS.border;
                    let pillColor = COLORS.textMuted;
                    if (item.ready)
                    {
                        pillBg = COLORS.accentSoft;
                        pillBorder = COLORS.accent;
                        pillColor = COLORS.accent;
                        if (isAuthenticated)
                            pillText = 'Ouvrir';
                        else
                            pillText = 'Connexion';
                    }

                    return (
                        <Pressable
                            key={item.tab}
                            onPress={() => onOpenTab(item.tab)}
                            accessibilityRole="button"
                            style={({ pressed }) =>
                            {
                                let opacity = 1;
                                if (pressed)
                                    opacity = 0.78;
                                return [styles.listRow, { opacity }];
                            }}
                        >
                            <View style={styles.userRowLeft}>
                                <ChibiIcon name={item.tab} variant="card" active={item.ready} />
                                <View style={styles.listRowText}>
                                    <Text style={styles.listRowTitle} numberOfLines={1}>
                                        {item.title}
                                    </Text>
                                    <Text style={styles.listRowSub} numberOfLines={2}>
                                        {item.desc}
                                    </Text>
                                </View>
                            </View>
                            <View
                                style={[
                                    styles.badgePill,
                                    { backgroundColor: pillBg, borderColor: pillBorder },
                                ]}
                            >
                                <Text style={[styles.badgePillText, { color: pillColor }]}>
                                    {pillText}
                                </Text>
                            </View>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

interface WipSectionProps
{
    chibi: ChibiIconName;
    icon: keyof typeof Ionicons.glyphMap;
    badge: string;
    title: string;
    description: string;
    onGoHome: () => void;
}

export function WipSection({ chibi, icon, badge, title, description, onGoHome }: WipSectionProps)
{
    return (
        <View style={styles.settingsWrap}>
            <View style={styles.sectionCard}>
                <View style={styles.heroBadge}>
                    <Ionicons name={icon} size={14} color={COLORS.accent} />
                    <Text style={styles.heroBadgeText}>{badge.toUpperCase()}</Text>
                </View>
                <View style={[styles.profileHeader, { marginBottom: 12 }]}>
                    <ChibiIcon name={chibi} variant="hero" active />
                    <View style={styles.profileMeta}>
                        <Text style={[styles.title, { marginBottom: 0 }]}>{title}</Text>
                    </View>
                </View>
                <Text style={[styles.subtitle, { color: COLORS.textSecondary }]}>{description}</Text>
                <View style={styles.actionsWrap}>
                    <SimpleButton
                        title="Retour à l'accueil"
                        icon="arrow-back"
                        onPress={onGoHome}
                        variant="outline"
                        compact
                    />
                </View>
            </View>
        </View>
    );
}

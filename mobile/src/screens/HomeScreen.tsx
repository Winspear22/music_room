/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   HomeScreen.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:56:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Pressable, Text, View } from 'react-native';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

type UpcomingTab = 'rooms' | 'playlists' | 'friends';

interface HomeScreenProps
{
    isAuthenticated: boolean;
    onGoLogin: () => void;
    onGoRegister: () => void;
    onGoProfile: () => void;
    onOpenTab: (tab: UpcomingTab) => void;
}

const UPCOMING_FEATURES: Array<{ tab: UpcomingTab; title: string; desc: string; ready: boolean }> = [
    { tab: 'friends', title: 'Amis & Profils', desc: 'Recherche, demandes, blocage mutuel et profils par visibilité', ready: true },
    { tab: 'rooms', title: 'Salles & Votes', desc: 'Événements musicaux et votes en direct pour le prochain morceau', ready: false },
    { tab: 'playlists', title: 'Playlists collaboratives', desc: 'Édition multi-utilisateurs de playlists en temps réel', ready: false },
];

export function HomeScreen({
    isAuthenticated,
    onGoLogin,
    onGoRegister,
    onGoProfile,
    onOpenTab,
}: HomeScreenProps)
{
    let heroTitle = 'Bienvenue sur Music Room';
    let heroSubtitle = 'La page principale est en ce moment en travaux. Connecte-toi ou crée un compte pour accéder à ton espace.';
    let actions = (
        <View style={styles.homeActions}>
            <SimpleButton title="Se connecter" onPress={onGoLogin} compact />
            <SimpleButton title="Créer un compte" onPress={onGoRegister} variant="outline" compact />
        </View>
    );

    if (isAuthenticated)
    {
        heroTitle = 'Bravo, tu es connecté !';
        heroSubtitle = 'Tu es sur la page principale, en ce moment en travaux.';
        actions = (
            <View style={styles.homeActions}>
                <SimpleButton title="Voir mon profil" onPress={onGoProfile} compact />
            </View>
        );
    }

    return (
        <View style={styles.settingsWrap}>
            <View style={styles.sectionCard}>
                <View style={styles.badgeWip}>
                    <Text style={styles.badgeWipText}>En travaux</Text>
                </View>
                <Text style={styles.title}>{heroTitle}</Text>
                <Text style={styles.subtitle}>{heroSubtitle}</Text>
                {actions}
            </View>

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Fonctionnalités Music Room</Text>
                <Text style={styles.sectionSub}>
                    Accède aux modules prêts ou découvre ceux à venir.
                </Text>
                {UPCOMING_FEATURES.map((item) =>
                {
                    let statusTag = <Text style={styles.metaLink}>Bientôt →</Text>;
                    if (item.ready)
                    {
                        if (isAuthenticated)
                            statusTag = <Text style={styles.inlineLink}>Ouvrir →</Text>;
                        else
                            statusTag = <Text style={styles.inlineLink}>Connexion →</Text>;
                    }
                    return (
                        <Pressable
                            key={item.tab}
                            style={styles.listRow}
                            onPress={() => onOpenTab(item.tab)}
                        >
                            <View style={styles.listRowText}>
                                <Text style={styles.listRowTitle}>{item.title}</Text>
                                <Text style={styles.listRowSub}>{item.desc}</Text>
                            </View>
                            {statusTag}
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

interface WipSectionProps
{
    title: string;
    description: string;
    onGoHome: () => void;
}

export function WipSection({ title, description, onGoHome }: WipSectionProps)
{
    return (
        <View style={styles.settingsWrap}>
            <View style={styles.sectionCard}>
                <View style={styles.badgeWip}>
                    <Text style={styles.badgeWipText}>En travaux</Text>
                </View>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.subtitle}>{description}</Text>
                <View style={styles.homeActions}>
                    <SimpleButton title="← Retour à l'accueil" onPress={onGoHome} variant="outline" compact />
                </View>
            </View>
        </View>
    );
}

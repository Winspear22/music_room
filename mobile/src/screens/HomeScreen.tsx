/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   HomeScreen.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:56:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:56:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Text, View } from 'react-native';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface HomeScreenProps
{
    isAuthenticated: boolean;
    onGoLogin: () => void;
    onGoRegister: () => void;
    onGoProfile: () => void;
}

const UPCOMING_FEATURES = [
    { title: 'Music Track Vote', desc: 'Salles musicales et votes en direct pour le prochain morceau' },
    { title: 'Playlist Editor', desc: 'Édition collaborative de playlists en temps réel' },
    { title: 'Control Delegation', desc: 'Partage du contrôle de lecture avec tes amis' },
];

export function HomeScreen({
    isAuthenticated,
    onGoLogin,
    onGoRegister,
    onGoProfile,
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
                <Text style={styles.sectionTitle}>Prochaines fonctionnalités</Text>
                <Text style={styles.sectionSub}>
                    Le cœur collaboratif de Music Room arrivera ici.
                </Text>
                {UPCOMING_FEATURES.map((item) => (
                    <View key={item.title} style={styles.listRow}>
                        <View style={styles.listRowText}>
                            <Text style={styles.listRowTitle}>{item.title}</Text>
                            <Text style={styles.listRowSub}>{item.desc}</Text>
                        </View>
                        <Text style={styles.metaLink}>Bientôt</Text>
                    </View>
                ))}
            </View>
        </View>
    );
}

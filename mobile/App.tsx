/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   App.tsx                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:35:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 06:41:33 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Field } from './src/components/Field';
import { SimpleButton } from './src/components/SimpleButton';

export default function App()
{
    const [pseudo, setPseudo] = useState('');
    const [message, setMessage] = useState('');

    function handleGreet()
    {
        const trimmed = pseudo.trim();
        if (!trimmed)
            return;
        setMessage(`Bonjour ${trimmed} !`);
    }

    let greeting = null;
    if (message !== '')
        greeting = <Text style={styles.message}>{message}</Text>;

    return (
        <View style={styles.page}>
            <View style={styles.card}>
                <Text style={styles.title}>Music Room</Text>
                <Field
                    label="Pseudo"
                    value={pseudo}
                    onChangeText={setPseudo}
                    placeholder="Barre de test"
                    autoCapitalize="none"
                />
                <SimpleButton title="Dire bonjour" onPress={handleGreet} />
                {greeting}
            </View>
            <StatusBar style="auto" />
        </View>
    );
}

const styles = StyleSheet.create({
    page: {
        flex: 1,
        backgroundColor: '#f5f5f5',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    card: {
        width: '100%',
        maxWidth: 400,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 20,
        textAlign: 'center',
    },
    message: {
        marginTop: 16,
        fontSize: 16,
        textAlign: 'center',
    },
});
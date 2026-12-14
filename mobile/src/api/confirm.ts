/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   confirm.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 04:12:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Alert, Platform } from 'react-native';

// Boîte de confirmation cross-platform (Web : window.confirm, Mobile : Alert natif)
export function confirmAction(title: string, message: string): Promise<boolean>
{
    if (Platform.OS === 'web')
        return Promise.resolve(window.confirm(`${title}\n\n${message}`));

    return new Promise((resolve) =>
    {
        Alert.alert(
            title,
            message,
            [
                { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
                { text: 'Confirmer', style: 'destructive', onPress: () => resolve(true) },
            ],
            {
                cancelable: true,
                onDismiss: () => resolve(false),
            },
        );
    });
}

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SimpleButton.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:33:31 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 06:39:17 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Pressable, Text, type ViewStyle } from 'react-native';
import { styles } from '../styles/styles';

interface SimpleButtonProps
{
    title: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    secondary?: boolean;
}

export function SimpleButton({
    title,
    onPress,
    loading = false,
    disabled = false,
    secondary = false,
}: SimpleButtonProps)
{
    const isDisabled = disabled || loading;
    const buttonStyles: ViewStyle[] = [styles.button];
    if (secondary)
        buttonStyles.push(styles.buttonSecondary);
    if (isDisabled)
        buttonStyles.push(styles.buttonDisabled);

    let label = title;
    if (loading)
        label = 'Chargement...';

    return (
        <Pressable style={buttonStyles} onPress={onPress} disabled={isDisabled}>
            <Text style={styles.buttonLabel}>{label}</Text>
        </Pressable>
    );
}
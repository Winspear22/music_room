/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SimpleButton.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:33:31 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Pressable, Text, type TextStyle, type ViewStyle } from 'react-native';
import { styles } from '../styles/styles';

interface SimpleButtonProps
{
    title: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    variant?: 'primary' | 'outline' | 'danger';
    compact?: boolean;
}

export function SimpleButton({
    title,
    onPress,
    loading = false,
    disabled = false,
    variant = 'primary',
    compact = false,
}: SimpleButtonProps)
{
    const isDisabled = disabled || loading;
    const buttonStyles: ViewStyle[] = [styles.button];
    const labelStyles: TextStyle[] = [styles.buttonLabel];

    if (variant === 'outline')
    {
        buttonStyles.push(styles.buttonOutline);
        labelStyles.push(styles.buttonLabelOutline);
    }
    if (variant === 'danger')
    {
        buttonStyles.push(styles.buttonDanger);
        labelStyles.push(styles.buttonLabelDanger);
    }
    if (compact)
        buttonStyles.push(styles.buttonCompact);
    if (isDisabled)
        buttonStyles.push(styles.buttonDisabled);

    let label = title;
    if (loading)
        label = 'Chargement...';

    return (
        <Pressable style={buttonStyles} onPress={onPress} disabled={isDisabled}>
            <Text style={labelStyles}>{label}</Text>
        </Pressable>
    );
}

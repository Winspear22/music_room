/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   Field.tsx                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:32:37 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Pressable, Text, TextInput, View } from 'react-native';
import { styles } from '../styles/styles';

interface FieldProps
{
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    secureTextEntry?: boolean;
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    keyboardType?: 'default' | 'email-address' | 'url';
    rightLinkLabel?: string;
    onRightLinkPress?: () => void;
}

export function Field({
    label,
    value,
    onChangeText,
    placeholder,
    secureTextEntry = false,
    autoCapitalize = 'sentences',
    keyboardType = 'default',
    rightLinkLabel,
    onRightLinkPress,
}: FieldProps)
{
    let rightLink = null;
    if (rightLinkLabel && onRightLinkPress)
    {
        rightLink = (
            <Pressable onPress={onRightLinkPress}>
                <Text style={styles.inlineLink}>{rightLinkLabel}</Text>
            </Pressable>
        );
    }

    return (
        <View style={styles.fieldWrapper}>
            <View style={styles.labelRow}>
                <Text style={styles.label}>{label}</Text>
                {rightLink}
            </View>
            <TextInput
                style={styles.input}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor="#9ca3af"
                secureTextEntry={secureTextEntry}
                autoCapitalize={autoCapitalize}
                keyboardType={keyboardType}
            />
        </View>
    );
}

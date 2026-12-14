/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   Field.tsx                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:32:37 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type ComponentRef, type RefObject, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { styles } from '../styles/styles';

export type FieldInputRef = ComponentRef<typeof TextInput>;

interface FieldProps
{
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    secureTextEntry?: boolean;
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    keyboardType?: 'default' | 'email-address' | 'url';
    returnKeyType?: 'done' | 'next' | 'go' | 'send';
    onSubmitEditing?: () => void;
    inputRef?: RefObject<FieldInputRef | null>;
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
    returnKeyType = 'done',
    onSubmitEditing,
    inputRef,
    rightLinkLabel,
    onRightLinkPress,
}: FieldProps)
{
    const [hidden, setHidden] = useState(secureTextEntry);

    let rightLink = null;
    if (rightLinkLabel && onRightLinkPress)
    {
        rightLink = (
            <Pressable onPress={onRightLinkPress}>
                <Text style={styles.inlineLink}>{rightLinkLabel}</Text>
            </Pressable>
        );
    }

    let toggleLabel = 'Afficher';
    if (!hidden)
        toggleLabel = 'Masquer';

    let inputView = (
        <TextInput
            ref={inputRef}
            style={styles.input}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#9ca3af"
            autoCapitalize={autoCapitalize}
            keyboardType={keyboardType}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
        />
    );

    if (secureTextEntry)
    {
        inputView = (
            <View style={styles.inputRow}>
                <TextInput
                    ref={inputRef}
                    style={styles.inputFlex}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor="#9ca3af"
                    secureTextEntry={hidden}
                    autoCapitalize={autoCapitalize}
                    keyboardType={keyboardType}
                    returnKeyType={returnKeyType}
                    onSubmitEditing={onSubmitEditing}
                />
                <Pressable
                    style={styles.passwordToggle}
                    onPress={() => setHidden(!hidden)}
                    hitSlop={6}
                >
                    <Text style={styles.passwordToggleText}>{toggleLabel}</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.fieldWrapper}>
            <View style={styles.labelRow}>
                <Text style={styles.label}>{label}</Text>
                {rightLink}
            </View>
            {inputView}
        </View>
    );
}

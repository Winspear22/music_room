/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   Field.tsx                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:32:37 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { type ComponentRef, type RefObject, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { COLORS } from '../styles/styles';

export type FieldInputRef = ComponentRef<typeof TextInput>;

interface FieldProps
{
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    secureTextEntry?: boolean;
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    keyboardType?: 'default' | 'email-address' | 'url' | 'phone-pad';
    returnKeyType?: 'done' | 'next' | 'go' | 'send';
    autoComplete?: TextInputProps['autoComplete'];
    textContentType?: TextInputProps['textContentType'];
    multiline?: boolean;
    maxLength?: number;
    helperText?: string;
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
    autoComplete,
    textContentType,
    multiline = false,
    maxLength,
    helperText,
    onSubmitEditing,
    inputRef,
    rightLinkLabel,
    onRightLinkPress,
}: FieldProps)
{
    const [hidden, setHidden] = useState(secureTextEntry);
    const [focused, setFocused] = useState(false);

    let borderColor = COLORS.inputBorder;
    if (focused)
        borderColor = COLORS.inputFocus;

    let rightHeader = null;
    if (rightLinkLabel && onRightLinkPress)
    {
        rightHeader = (
            <Pressable onPress={onRightLinkPress} hitSlop={10} accessibilityRole="link">
                <Text style={localStyles.inlineLink}>{rightLinkLabel}</Text>
            </Pressable>
        );
    }
    else if (maxLength !== undefined && multiline)
    {
        rightHeader = (
            <Text style={localStyles.counter}>
                {value.length}/{maxLength}
            </Text>
        );
    }

    let eyeIcon: keyof typeof Ionicons.glyphMap = 'eye-outline';
    let eyeLabel = 'Afficher le mot de passe';
    if (!hidden)
    {
        eyeIcon = 'eye-off-outline';
        eyeLabel = 'Masquer le mot de passe';
    }

    let inputStyle = localStyles.inputFlex;
    if (multiline)
        inputStyle = localStyles.inputMultiline;

    return (
        <View style={localStyles.wrapper}>
            <View style={localStyles.labelRow}>
                <Text style={localStyles.label}>{label}</Text>
                {rightHeader}
            </View>
            <View style={[localStyles.box, { borderColor }]}>
                <TextInput
                    ref={inputRef}
                    style={inputStyle}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={COLORS.placeholder}
                    secureTextEntry={secureTextEntry && hidden}
                    autoCapitalize={autoCapitalize}
                    keyboardType={keyboardType}
                    returnKeyType={returnKeyType}
                    autoComplete={autoComplete}
                    textContentType={textContentType}
                    multiline={multiline}
                    maxLength={maxLength}
                    onSubmitEditing={onSubmitEditing}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    accessibilityLabel={label}
                />
                {secureTextEntry && (
                    <Pressable
                        style={localStyles.toggleBtn}
                        onPress={() => setHidden(!hidden)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={eyeLabel}
                    >
                        <Ionicons name={eyeIcon} size={20} color={COLORS.textMuted} />
                    </Pressable>
                )}
            </View>
            {helperText && <Text style={localStyles.helper}>{helperText}</Text>}
        </View>
    );
}

const localStyles = StyleSheet.create({
    wrapper: {
        marginBottom: 14,
    },
    labelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
        gap: 8,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.textSecondary,
    },
    inlineLink: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.accent,
    },
    counter: {
        fontSize: 12,
        fontWeight: '500',
        color: COLORS.textMuted,
    },
    box: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.inputBg,
        borderWidth: 1.5,
        borderRadius: 10,
        minHeight: 46,
    },
    inputFlex: {
        flex: 1,
        color: COLORS.text,
        paddingHorizontal: 13,
        paddingVertical: 11,
        fontSize: 15,
    },
    inputMultiline: {
        flex: 1,
        color: COLORS.text,
        paddingHorizontal: 13,
        paddingVertical: 11,
        fontSize: 15,
        minHeight: 92,
        textAlignVertical: 'top',
    },
    toggleBtn: {
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    helper: {
        fontSize: 12,
        color: COLORS.textMuted,
        marginTop: 5,
        lineHeight: 16,
    },
});

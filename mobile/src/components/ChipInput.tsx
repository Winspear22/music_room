/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ChipInput.tsx                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 05:03:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../styles/styles';

interface ChipInputProps
{
    label: string;
    items: string[];
    maxItems: number;
    placeholder: string;
    suggestions?: string[];
    onChange: (next: string[]) => void;
}

export function ChipInput({
    label,
    items,
    maxItems,
    placeholder,
    suggestions = [],
    onChange,
}: ChipInputProps)
{
    const [draft, setDraft] = useState('');
    const [focused, setFocused] = useState(false);

    function addValue(raw: string)
    {
        const parts = raw.split(',').map((p) => p.trim()).filter((p) => p.length > 0);
        if (parts.length === 0)
            return;
        const lowerExisting = new Set(items.map((item) => item.toLowerCase()));
        const next = [...items];
        parts.forEach((entry) =>
        {
            const key = entry.toLowerCase();
            if (next.length >= maxItems || lowerExisting.has(key))
                return;
            lowerExisting.add(key);
            next.push(entry.slice(0, 40));
        });
        onChange(next);
        setDraft('');
    }

    function handleTextChange(text: string)
    {
        if (text.includes(','))
        {
            addValue(text);
            return;
        }
        setDraft(text);
    }

    function removeIndex(index: number)
    {
        onChange(items.filter((_val, i) => i !== index));
    }

    const lowerSet = new Set(items.map((item) => item.toLowerCase()));
    const availableSuggestions = suggestions.filter((s) => !lowerSet.has(s.toLowerCase()));

    let borderColor = COLORS.inputBorder;
    if (focused)
        borderColor = COLORS.inputFocus;

    return (
        <View style={localStyles.wrap}>
            <View style={localStyles.headerRow}>
                <Text style={localStyles.label}>{label}</Text>
                <Text style={localStyles.count}>
                    {items.length}/{maxItems}
                </Text>
            </View>

            <View style={localStyles.chipList}>
                {items.map((tag, index) => (
                    <View key={`${tag}-${index}`} style={localStyles.chip}>
                        <Text style={localStyles.chipText}>{tag}</Text>
                        <Pressable
                            onPress={() => removeIndex(index)}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Retirer ${tag}`}
                            style={localStyles.removeBtn}
                        >
                            <Ionicons name="close" size={14} color={COLORS.textMuted} />
                        </Pressable>
                    </View>
                ))}
            </View>

            {items.length < maxItems && (
                <View style={localStyles.inputRow}>
                    <TextInput
                        style={[localStyles.input, { borderColor }]}
                        value={draft}
                        onChangeText={handleTextChange}
                        placeholder={placeholder}
                        placeholderTextColor={COLORS.placeholder}
                        returnKeyType="done"
                        onSubmitEditing={() => addValue(draft)}
                        onFocus={() => setFocused(true)}
                        onBlur={() => setFocused(false)}
                        accessibilityLabel={label}
                    />
                    <Pressable
                        onPress={() => addValue(draft)}
                        disabled={!draft.trim()}
                        accessibilityRole="button"
                        accessibilityLabel="Ajouter un tag"
                        style={({ pressed }) =>
                        {
                            let opacity = 1;
                            if (!draft.trim())
                                opacity = 0.45;
                            else if (pressed)
                                opacity = 0.8;
                            return [localStyles.addBtn, { opacity }];
                        }}
                    >
                        <Ionicons name="add" size={20} color="#FFFFFF" />
                    </Pressable>
                </View>
            )}

            {availableSuggestions.length > 0 && items.length < maxItems && (
                <View style={localStyles.suggestRow}>
                    {availableSuggestions.slice(0, 6).map((item) => (
                        <Pressable
                            key={item}
                            onPress={() => addValue(item)}
                            accessibilityRole="button"
                            style={({ pressed }) =>
                            {
                                let opacity = 1;
                                if (pressed)
                                    opacity = 0.7;
                                return [localStyles.suggestChip, { opacity }];
                            }}
                        >
                            <Text style={localStyles.suggestText}>+ {item}</Text>
                        </Pressable>
                    ))}
                </View>
            )}
        </View>
    );
}

const localStyles = StyleSheet.create({
    wrap: {
        marginBottom: 16,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.textSecondary,
    },
    count: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textMuted,
    },
    chipList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 10,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingLeft: 12,
        paddingRight: 8,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: COLORS.chipBg,
        borderWidth: 1,
        borderColor: COLORS.chipBorder,
    },
    chipText: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.chipText,
    },
    removeBtn: {
        minWidth: 22,
        minHeight: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    input: {
        flex: 1,
        minHeight: 44,
        backgroundColor: COLORS.inputBg,
        color: COLORS.text,
        borderWidth: 1.5,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 14,
    },
    addBtn: {
        width: 44,
        height: 44,
        borderRadius: 10,
        backgroundColor: COLORS.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    suggestRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 8,
    },
    suggestChip: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: COLORS.borderStrong,
        borderStyle: 'dashed',
    },
    suggestText: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.textMuted,
    },
});

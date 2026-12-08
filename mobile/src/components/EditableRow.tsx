/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   EditableRow.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 04:03:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { styles } from '../styles/styles';
import { SimpleButton } from './SimpleButton';

interface EditableRowProps
{
    label: string;
    value: string;
    placeholder: string;
    tags?: string[];
    keyboardType?: 'default' | 'url';
    autoCapitalize?: 'none' | 'sentences';
    isEditing: boolean;
    disabled: boolean;
    onStartEdit: () => void;
    onCancel: () => void;
    onSave: (nextValue: string) => Promise<void>;
}

export function EditableRow({
    label,
    value,
    placeholder,
    tags,
    keyboardType = 'default',
    autoCapitalize = 'sentences',
    isEditing,
    disabled,
    onStartEdit,
    onCancel,
    onSave,
}: EditableRowProps)
{
    const [draft, setDraft] = useState(value);

    function handleStart()
    {
        setDraft(value);
        onStartEdit();
    }

    function handleCancel()
    {
        setDraft(value);
        onCancel();
    }

    async function handleConfirm()
    {
        if (disabled)
            return;
        await onSave(draft);
    }

    if (isEditing)
    {
        return (
            <View style={styles.editBlock}>
                <Text style={styles.label}>{label}</Text>
                <TextInput
                    style={styles.input}
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={placeholder}
                    placeholderTextColor="#9ca3af"
                    keyboardType={keyboardType}
                    autoCapitalize={autoCapitalize}
                    returnKeyType="done"
                    onSubmitEditing={handleConfirm}
                    autoFocus
                />
                <View style={styles.rowActions}>
                    <SimpleButton
                        title="Valider"
                        onPress={handleConfirm}
                        loading={disabled}
                        compact
                    />
                    <SimpleButton
                        title="Annuler"
                        onPress={handleCancel}
                        disabled={disabled}
                        variant="outline"
                        compact
                    />
                </View>
            </View>
        );
    }

    let displayView = <Text style={styles.valueEmpty}>Non renseigné</Text>;
    if (tags && tags.length > 0)
    {
        displayView = (
            <View style={styles.chipList}>
                {tags.map((tag, index) => (
                    <View key={`${tag}-${index}`} style={styles.chip}>
                        <Text style={styles.chipText}>{tag}</Text>
                    </View>
                ))}
            </View>
        );
    }
    else if (value !== '')
    {
        displayView = <Text style={styles.valueText}>{value}</Text>;
    }

    return (
        <View style={styles.listRow}>
            <View style={styles.listRowText}>
                <Text style={styles.label}>{label}</Text>
                {displayView}
            </View>
            <SimpleButton
                title="Modifier"
                onPress={handleStart}
                disabled={disabled}
                variant="outline"
                compact
            />
        </View>
    );
}

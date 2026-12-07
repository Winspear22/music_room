/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   styles.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:38:43 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 06:38:46 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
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
    fieldWrapper: {
        width: '100%',
        marginBottom: 14,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 6,
        padding: 10,
        fontSize: 16,
        backgroundColor: '#fff',
    },
    button: {
        width: '100%',
        backgroundColor: '#111',
        padding: 12,
        borderRadius: 6,
        alignItems: 'center',
        marginTop: 6,
    },
    buttonSecondary: {
        backgroundColor: '#555',
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonLabel: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    error: {
        color: '#b00020',
        marginTop: 12,
        textAlign: 'center',
    },
    success: {
        color: '#0a7a2f',
        marginTop: 12,
        textAlign: 'center',
    },
    link: {
        color: '#0066cc',
        marginTop: 14,
        textAlign: 'center',
        fontSize: 14,
    },
});
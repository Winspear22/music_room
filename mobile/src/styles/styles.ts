/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   styles.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:38:43 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Platform, StatusBar, StyleSheet } from 'react-native';

let topInset = 0;
if (Platform.OS === 'android')
    topInset = StatusBar.currentHeight ?? 24;
if (Platform.OS === 'ios')
    topInset = 44;

export const styles = StyleSheet.create({
    shell: {
        flex: 1,
        backgroundColor: '#f4f5f7',
    },
    navbar: {
        backgroundColor: '#ffffff',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
        paddingTop: topInset,
        paddingHorizontal: 20,
    },
    navbarInner: {
        width: '100%',
        maxWidth: 960,
        alignSelf: 'center',
        height: 58,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    brand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    brandBadge: {
        width: 30,
        height: 30,
        borderRadius: 8,
        backgroundColor: '#111827',
        alignItems: 'center',
        justifyContent: 'center',
    },
    brandIcon: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
    },
    brandName: {
        fontSize: 17,
        fontWeight: '700',
        color: '#111827',
    },
    navActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    navLink: {
        fontSize: 14,
        fontWeight: '500',
        color: '#374151',
    },
    navLinkActive: {
        color: '#111827',
        fontWeight: '700',
    },
    authScroll: {
        flex: 1,
    },
    authScrollContent: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingVertical: 32,
    },
    pageScroll: {
        flex: 1,
    },
    pageScrollContent: {
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 28,
        paddingBottom: 48,
    },
    card: {
        width: '100%',
        maxWidth: 420,
        backgroundColor: '#ffffff',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        padding: 28,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
    },
    settingsWrap: {
        width: '100%',
        maxWidth: 640,
        gap: 18,
    },
    sectionCard: {
        width: '100%',
        backgroundColor: '#ffffff',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        padding: 24,
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: '#111827',
        marginBottom: 6,
    },
    subtitle: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 22,
        lineHeight: 20,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#111827',
        marginBottom: 4,
    },
    sectionSub: {
        fontSize: 13,
        color: '#6b7280',
        marginBottom: 16,
    },
    groupLabel: {
        fontSize: 11,
        fontWeight: '700',
        color: '#6b7280',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        marginTop: 8,
        marginBottom: 10,
    },
    fieldWrapper: {
        width: '100%',
        marginBottom: 14,
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: '#374151',
    },
    inlineLink: {
        fontSize: 13,
        fontWeight: '500',
        color: '#2563eb',
    },
    input: {
        borderWidth: 1,
        borderColor: '#d1d5db',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
        color: '#111827',
        backgroundColor: '#ffffff',
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#d1d5db',
        borderRadius: 8,
        backgroundColor: '#ffffff',
    },
    inputFlex: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
        color: '#111827',
    },
    passwordToggle: {
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    passwordToggleText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#4b5563',
    },
    button: {
        width: '100%',
        backgroundColor: '#111827',
        paddingVertical: 11,
        paddingHorizontal: 16,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 4,
    },
    buttonOutline: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#d1d5db',
    },
    buttonDanger: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#fca5a5',
    },
    buttonCompact: {
        width: 'auto',
        paddingVertical: 7,
        paddingHorizontal: 12,
        marginTop: 0,
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonLabel: {
        color: '#ffffff',
        fontSize: 14,
        fontWeight: '600',
    },
    buttonLabelOutline: {
        color: '#111827',
    },
    buttonLabelDanger: {
        color: '#b91c1c',
    },
    dividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 20,
        gap: 12,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#e5e7eb',
    },
    dividerText: {
        fontSize: 12,
        color: '#6b7280',
    },
    socialRow: {
        flexDirection: 'row',
        gap: 10,
    },
    socialButton: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#d1d5db',
        borderRadius: 8,
        paddingVertical: 10,
        alignItems: 'center',
        backgroundColor: '#ffffff',
    },
    socialLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: '#111827',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 22,
        gap: 6,
    },
    footerText: {
        fontSize: 13,
        color: '#6b7280',
    },
    metaFooter: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 16,
        gap: 10,
    },
    metaLink: {
        fontSize: 12,
        color: '#6b7280',
    },
    serverBox: {
        width: '100%',
        maxWidth: 420,
        backgroundColor: '#ffffff',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        padding: 16,
        marginTop: 12,
    },
    profileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    avatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#111827',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    avatarImage: {
        width: 56,
        height: 56,
        borderRadius: 28,
    },
    avatarText: {
        color: '#ffffff',
        fontSize: 19,
        fontWeight: '700',
    },
    profileMeta: {
        flex: 1,
    },
    profileName: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111827',
    },
    profileHandle: {
        fontSize: 13,
        color: '#6b7280',
        marginTop: 2,
    },
    badgeOk: {
        backgroundColor: '#dcfce7',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    badgeOkText: {
        color: '#166534',
        fontSize: 12,
        fontWeight: '600',
    },
    badgeWip: {
        alignSelf: 'flex-start',
        backgroundColor: '#fef3c7',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        marginBottom: 12,
    },
    badgeWipText: {
        color: '#92400e',
        fontSize: 12,
        fontWeight: '600',
    },
    homeActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
    },
    listRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
        gap: 12,
    },
    listRowText: {
        flex: 1,
    },
    listRowTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#111827',
    },
    listRowSub: {
        fontSize: 12,
        color: '#6b7280',
        marginTop: 2,
    },
    rowActions: {
        flexDirection: 'row',
        gap: 8,
    },
    editBlock: {
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
        gap: 10,
    },
    valueText: {
        fontSize: 14,
        color: '#111827',
        marginTop: 3,
    },
    valueEmpty: {
        fontSize: 14,
        color: '#9ca3af',
        fontStyle: 'italic',
        marginTop: 3,
    },
    chipList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 6,
    },
    chip: {
        backgroundColor: '#f3f4f6',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 3,
    },
    chipText: {
        fontSize: 12,
        fontWeight: '500',
        color: '#1f2937',
    },
    alertRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    alertBody: {
        flex: 1,
    },
    alertAction: {
        marginTop: 6,
    },
    alertClose: {
        fontSize: 14,
        fontWeight: '700',
        color: '#6b7280',
        paddingHorizontal: 2,
    },
    tabBar: {
        flexDirection: 'row',
        backgroundColor: '#ffffff',
        borderTopWidth: 1,
        borderTopColor: '#e5e7eb',
        paddingTop: 8,
        paddingBottom: 10,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
    },
    tabIcon: {
        fontSize: 16,
        color: '#6b7280',
    },
    tabLabel: {
        fontSize: 11,
        fontWeight: '500',
        color: '#6b7280',
    },
    tabActive: {
        color: '#111827',
        fontWeight: '700',
    },
    authWrap: {
        width: '100%',
        alignItems: 'center',
    },
    resendWrap: {
        marginTop: 18,
    },
    avatarSm: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#111827',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    avatarSmImage: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    avatarSmText: {
        color: '#ffffff',
        fontSize: 14,
        fontWeight: '700',
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 14,
    },
    segmentRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    segmentBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        backgroundColor: '#f9fafb',
    },
    segmentBtnActive: {
        backgroundColor: '#111827',
        borderColor: '#111827',
    },
    segmentText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#374151',
    },
    segmentTextActive: {
        color: '#ffffff',
    },
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 14,
    },
    searchInput: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#d1d5db',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 9,
        fontSize: 14,
        color: '#111827',
        backgroundColor: '#ffffff',
    },
    userRowLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    emptyState: {
        fontSize: 13,
        color: '#6b7280',
        paddingVertical: 14,
    },
    badgeNeutral: {
        backgroundColor: '#f3f4f6',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
    },
    badgeNeutralText: {
        color: '#374151',
        fontSize: 12,
        fontWeight: '600',
    },
    lockBox: {
        backgroundColor: '#f9fafb',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 8,
        padding: 12,
        marginTop: 4,
        marginBottom: 10,
    },
    lockText: {
        fontSize: 13,
        color: '#6b7280',
        lineHeight: 18,
    },
    infoRow: {
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    backRow: {
        marginBottom: 4,
        alignSelf: 'flex-start',
    },
    profileActionsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 16,
    },
    alertError: {
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
    },
    alertErrorText: {
        color: '#b91c1c',
        fontSize: 13,
        lineHeight: 18,
    },
    alertSuccess: {
        backgroundColor: '#f0fdf4',
        borderWidth: 1,
        borderColor: '#bbf7d0',
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
    },
    alertSuccessText: {
        color: '#166534',
        fontSize: 13,
        lineHeight: 18,
    },
    centerLoading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

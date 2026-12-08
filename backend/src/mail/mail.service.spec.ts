/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   mail.service.spec.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 03:50:12 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 03:50:37 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// CE N'EST QU'UNE PAGE DE TESTS, PAS BESOIN DE TOUT RELIRE OU COMPRENDRE
import { vi } from 'vitest';

// 1. On crée une fausse fonction `sendMail` qui fait semblant de réussir
const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'test-id' });

// 2. On intercepte l'import du module 'nodemailer' AVANT de charger MailService
vi.mock('nodemailer', () => ({
  createTransport: vi.fn(() => ({
    sendMail: sendMailMock,
  })),
}));

// 3. Import dynamique (obligatoire après vi.mock en ESM) pour que MailService utilise notre faux nodemailer
const { MailService } = await import('./mail.service.js');

describe('MailService', () => {
  const service = new MailService({
    host: 'mailpit',
    port: 1025,
    from: 'noreply@musicroom.local',
    frontendUrl: 'http://localhost:8081',
  });

  beforeEach(() => {
    // Remet à zéro le compteur d'appels entre chaque test
    sendMailMock.mockClear();
  });

  it('sends email verification with token', async () => {
    await service.sendEmailVerification('alice@test.local', 'verify-token-123');

    // On vérifie que sendMail a été appelé 1 fois avec les bons champs
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'noreply@musicroom.local',
        to: 'alice@test.local',
        text: expect.stringContaining('verify-token-123'),
        html: expect.stringContaining('verify-token-123'),
      }),
    );
  });

  it('sends password reset email with token', async () => {
    await service.sendPasswordReset('bob@test.local', 'reset-token-456');

    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'bob@test.local',
        text: expect.stringContaining('reset-token-456'),
        html: expect.stringContaining('reset-token-456'),
      }),
    );
  });
});
/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   password.service.spec.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:39:57 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:43:02 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// backend/src/auth/password.service.spec.ts
import { PasswordService } from './password.service.js';

describe('PasswordService (Argon2id)', () => {
  const service = new PasswordService();

  it('hashes with argon2id, uses random salts, and verifies correctly', async () => {
    const hash1 = await service.hashPassword('SuperSecure#2026');
    const hash2 = await service.hashPassword('SuperSecure#2026');

    expect(hash1.startsWith('$argon2id$')).toBe(true);
    // Deux hashs du même mot de passe doivent être différents (sel aléatoire)
    expect(hash1).not.toBe(hash2);
    await expect(service.verifyPassword(hash1, 'SuperSecure#2026')).resolves.toBe(true);
    await expect(service.verifyPassword(hash1, 'WrongPassword#2026')).resolves.toBe(false);
  });

  it('returns false on malformed hash instead of throwing', async () => {
    await expect(service.verifyPassword('not-a-valid-hash', 'anything')).resolves.toBe(false);
  });
});
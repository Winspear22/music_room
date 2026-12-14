/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   user-profile.mapper.spec.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 07:12:08 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:04:12 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// backend/src/users/mappers/user-profile.mapper.spec.ts
import { type User } from '../entities/user.entity.js';
import { toProfileResponse } from './user-profile.mapper.js';

const mockUser = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'alice@42.fr',
  username: 'alice',
  passwordHash: '$argon2id$secret',
  isEmailVerified: true,
  displayName: 'Alice',
  avatarUrl: null,
  bio: 'Techno lover',
  friendsInfo: { city: 'Paris' },
  privateInfo: { phoneNumber: '+33612345678' },
  musicPreferences: { genres: ['Techno'] },
  createdAt: new Date(),
  updatedAt: new Date(),
} as User;

describe('toProfileResponse (V.1 & V.6 isolation)', () => {
  it('returns all 4 levels for self without passwordHash', () => {
    const res = toProfileResponse(mockUser, 'self');
    expect(res.email).toBe('alice@42.fr');
    expect(res.privateInfo).toEqual({ phoneNumber: '+33612345678' });
    expect(res.friendsInfo).toEqual({ city: 'Paris' });
    expect(res.musicPreferences).toEqual({ genres: ['Techno'] });
    expect(res.hasPassword).toBe(true);
    expect((res as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('hides privateInfo and email from friends', () => {
    const res = toProfileResponse(mockUser, 'friend');
    expect(res.friendsInfo).toEqual({ city: 'Paris' });
    expect(res.privateInfo).toBeUndefined();
    expect(res.email).toBeUndefined();
    expect(res.hasPassword).toBeUndefined();
    expect((res as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('hides both privateInfo and friendsInfo from strangers', () => {
    const res = toProfileResponse(mockUser, 'public');
    expect(res.displayName).toBe('Alice');
    expect(res.musicPreferences).toEqual({ genres: ['Techno'] });
    expect(res.friendsInfo).toBeUndefined();
    expect(res.privateInfo).toBeUndefined();
    expect(res.email).toBeUndefined();
  });
});
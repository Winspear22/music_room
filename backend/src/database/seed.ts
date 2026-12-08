/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   seed.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:35:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:35:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import argon2 from 'argon2';
import { Like } from 'typeorm';
import { Friendship, FriendshipStatus } from '../friends/entities/friendship.entity.js';
import { UserBlock } from '../friends/entities/user-block.entity.js';
import { User } from '../users/entities/user.entity.js';
import { AppDataSource } from './data-source.js';

const SEED_DOMAIN = '@seed.musicroom.local';
const SEED_PASSWORD = 'MusicRoom#2026';

interface SeedUserSpec
{
    username: string;
    displayName: string;
    avatarUrl: string;
    bio: string;
    city: string;
    birthDate: string;
    instagramHandle: string;
    favoriteVenue: string;
    phoneNumber: string;
    personalAddress: string;
    genres: string[];
    artists: string[];
    moods: string[];
}

const SEED_USERS: SeedUserSpec[] = [
    {
        username: 'alice_dj',
        displayName: 'Alice Martin',
        avatarUrl: 'https://i.pravatar.cc/200?u=alice_dj',
        bio: 'DJ amateur techno & house à Paris. Toujours partante pour une session live.',
        city: 'Paris',
        birthDate: '1999-05-14',
        instagramHandle: '@alice_dj_paris',
        favoriteVenue: 'Rex Club',
        phoneNumber: '+33600000001',
        personalAddress: '12 Rue Oberkampf, Paris',
        genres: ['Techno', 'House', 'Acid'],
        artists: ['Daft Punk', 'Laurent Garnier'],
        moods: ['Party', 'Energy'],
    },
    {
        username: 'bob_jazz',
        displayName: 'Bob Dupont',
        avatarUrl: 'https://i.pravatar.cc/200?u=bob_jazz',
        bio: 'Collectionneur de vinyles jazz, soul et funk.',
        city: 'Lyon',
        birthDate: '1997-11-02',
        instagramHandle: '@bob_vinyls',
        favoriteVenue: 'Hot Club de Lyon',
        phoneNumber: '+33600000002',
        personalAddress: '8 Rue de la République, Lyon',
        genres: ['Jazz', 'Soul', 'Funk'],
        artists: ['Miles Davis', 'Nina Simone'],
        moods: ['Chill', 'Focus'],
    },
    {
        username: 'chloe_pop',
        displayName: 'Chloé Bernard',
        avatarUrl: 'https://i.pravatar.cc/200?u=chloe_pop',
        bio: 'Synthwave, indie pop et playlists nocturnes.',
        city: 'Marseille',
        birthDate: '2001-03-21',
        instagramHandle: '@chloe_synth',
        favoriteVenue: 'Friche la Belle de Mai',
        phoneNumber: '+33600000003',
        personalAddress: '45 Cours Julien, Marseille',
        genres: ['Indie Pop', 'Synthwave'],
        artists: ['Phoenix', 'Tame Impala'],
        moods: ['Dreamy', 'Night'],
    },
    {
        username: 'david_rap',
        displayName: 'David Moreau',
        avatarUrl: 'https://i.pravatar.cc/200?u=david_rap',
        bio: 'Beatmaker hip-hop & lo-fi. Envoie tes meilleurs samples.',
        city: 'Paris',
        birthDate: '2000-08-09',
        instagramHandle: '@david_beats',
        favoriteVenue: 'La Place',
        phoneNumber: '+33600000004',
        personalAddress: '96 Bd Bessières, Paris',
        genres: ['Hip-Hop', 'Lo-Fi'],
        artists: ['Kendrick Lamar', 'Nujabes'],
        moods: ['Focus', 'Chill'],
    },
    {
        username: 'emma_rock',
        displayName: 'Emma Lefèvre',
        avatarUrl: 'https://i.pravatar.cc/200?u=emma_rock',
        bio: 'Guitariste rock alternatif & post-punk.',
        city: 'Bordeaux',
        birthDate: '1998-01-30',
        instagramHandle: '@emma_riffs',
        favoriteVenue: 'Rock School Barbey',
        phoneNumber: '+33600000005',
        personalAddress: '18 Cours Barbey, Bordeaux',
        genres: ['Rock', 'Post-Punk', 'Indie'],
        artists: ['Radiohead', 'Arctic Monkeys'],
        moods: ['Workout', 'Energy'],
    },
    {
        username: 'frank_blocked',
        displayName: 'Frank Test',
        avatarUrl: 'https://i.pravatar.cc/200?u=frank_blocked',
        bio: 'Compte pré-bloqué par Alice pour tester le blocage mutuel.',
        city: 'Lille',
        birthDate: '1996-07-17',
        instagramHandle: '@frank_lille',
        favoriteVenue: 'L Aéronef',
        phoneNumber: '+33600000006',
        personalAddress: '5 Rue Solférino, Lille',
        genres: ['Electro'],
        artists: ['Justice'],
        moods: ['Party'],
    },
];

async function upsertSeedUsers(passwordHash: string): Promise<Map<string, User>>
{
    const userRepo = AppDataSource.getRepository(User);
    const map = new Map<string, User>();

    await SEED_USERS.reduce(async (prev, spec) =>
    {
        await prev;
        const email = `${spec.username.split('_')[0]}${SEED_DOMAIN}`;
        const existing = await userRepo.findOne({ where: { email } });
        if (existing)
        {
            map.set(spec.username, existing);
            return;
        }
        const saved = await userRepo.save(
            userRepo.create({
                email,
                username: spec.username,
                passwordHash,
                isEmailVerified: true,
                displayName: spec.displayName,
                avatarUrl: spec.avatarUrl,
                bio: spec.bio,
                friendsInfo: {
                    city: spec.city,
                    birthDate: spec.birthDate,
                    instagramHandle: spec.instagramHandle,
                    favoriteVenue: spec.favoriteVenue,
                },
                privateInfo: {
                    phoneNumber: spec.phoneNumber,
                    personalAddress: spec.personalAddress,
                },
                musicPreferences: {
                    genres: spec.genres,
                    artists: spec.artists,
                    moods: spec.moods,
                },
            }),
        );
        map.set(spec.username, saved);
    }, Promise.resolve());

    return map;
}

async function ensureFriendship(requesterId: string, addresseeId: string, status: FriendshipStatus): Promise<void>
{
    const repo = AppDataSource.getRepository(Friendship);
    const existing = await repo.findOne({
        where: [
            { requesterId, addresseeId },
            { requesterId: addresseeId, addresseeId: requesterId },
        ],
        select: { id: true },
    });
    if (existing)
        return;
    await repo.save(repo.create({ requesterId, addresseeId, status }));
}

async function ensureBlock(blockerId: string, blockedId: string): Promise<void>
{
    const repo = AppDataSource.getRepository(UserBlock);
    const existing = await repo.findOne({
        where: { blockerId, blockedId },
        select: { id: true },
    });
    if (existing)
        return;
    await repo.save(repo.create({ blockerId, blockedId }));
}

async function run(): Promise<void>
{
    if (process.env.NODE_ENV === 'production')
        throw new Error('Refusing to run dev seed script in production!');

    const isClean = process.argv.includes('--clean');
    await AppDataSource.initialize();

    try
    {
        if (isClean)
        {
            const res = await AppDataSource.getRepository(User).delete({
                email: Like(`%${SEED_DOMAIN}`),
            });
            console.log(`Unseed OK: ${res.affected ?? 0} mock user(s) removed.`);
            return;
        }

        const passwordHash = await argon2.hash(SEED_PASSWORD, {
            type: argon2.argon2id,
            memoryCost: 19456,
            timeCost: 2,
            parallelism: 1,
        });

        const users = await upsertSeedUsers(passwordHash);
        const alice = users.get('alice_dj')!;
        const bob = users.get('bob_jazz')!;
        const chloe = users.get('chloe_pop')!;
        const david = users.get('david_rap')!;
        const emma = users.get('emma_rock')!;
        const frank = users.get('frank_blocked')!;

        await ensureFriendship(alice.id, bob.id, FriendshipStatus.ACCEPTED);
        await ensureFriendship(alice.id, chloe.id, FriendshipStatus.ACCEPTED);
        await ensureFriendship(david.id, alice.id, FriendshipStatus.PENDING);
        await ensureFriendship(alice.id, emma.id, FriendshipStatus.PENDING);
        await ensureBlock(alice.id, frank.id);

        console.log('Seed OK! 6 comptes vérifiés prêts (mot de passe : MusicRoom#2026) :');
        console.log('  - alice@seed.musicroom.local  (2 amis: bob, chloe | reçue: david | envoyée: emma | bloqué: frank)');
        console.log('  - bob@seed.musicroom.local    (ami avec alice)');
        console.log('  - chloe@seed.musicroom.local  (amie avec alice)');
        console.log('  - david@seed.musicroom.local  (demande envoyée à alice)');
        console.log('  - emma@seed.musicroom.local   (demande reçue d alice)');
        console.log('  - frank@seed.musicroom.local  (bloqué par alice)');
    }
    finally
    {
        await AppDataSource.destroy();
    }
}

await run();

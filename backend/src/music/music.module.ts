import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TrackCatalogService } from './catalog/track-catalog.service.js';
import { DEEZER_FETCH, DeezerHttpClient } from './deezer/deezer-http.client.js';
import { DeezerMusicProvider } from './deezer/deezer.provider.js';
import { MusicTrackEntity } from './entities/music-track.entity.js';
import { MusicCacheService } from './music-cache.service.js';
import { MUSIC_PROVIDER } from './music-provider.types.js';
import { MusicController } from './music.controller.js';
import { MusicService } from './music.service.js';

// Module fournisseur musical. Pour changer de fournisseur : nouvelle classe MusicProvider + binding MUSIC_PROVIDER.
@Module({
    imports: [TypeOrmModule.forFeature([MusicTrackEntity])],
    controllers: [MusicController],
    providers: [
        { provide: DEEZER_FETCH, useValue: (input: string, init?: RequestInit) => fetch(input, init) },
        DeezerHttpClient,
        DeezerMusicProvider,
        { provide: MUSIC_PROVIDER, useExisting: DeezerMusicProvider },
        MusicCacheService,
        MusicService,
        TrackCatalogService,
    ],
    exports: [MusicService, TrackCatalogService],
})
export class MusicModule
{}

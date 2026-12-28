import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlaylistCollaborator } from './entities/playlist-collaborator.entity.js';
import { PlaylistTrack } from './entities/playlist-track.entity.js';
import { Playlist } from './entities/playlist.entity.js';
import { PlaylistsController } from './playlists.controller.js';
import { PlaylistsService } from './playlists.service.js';

@Module({
    imports: [TypeOrmModule.forFeature([Playlist, PlaylistCollaborator, PlaylistTrack])],
    controllers: [PlaylistsController],
    providers: [PlaylistsService],
})
export class PlaylistsModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DelegationController } from './delegation.controller.js';
import { DelegationService } from './delegation.service.js';
import { Delegation } from './entities/delegation.entity.js';
import { Device } from './entities/device.entity.js';
import { PlayerSession } from './entities/player-session.entity.js';

@Module({
    imports: [TypeOrmModule.forFeature([Device, Delegation, PlayerSession])],
    controllers: [DelegationController],
    providers: [DelegationService],
})
export class DelegationModule {}

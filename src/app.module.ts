import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludController } from './salud/salud.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [SaludController],
})
export class AppModule {}

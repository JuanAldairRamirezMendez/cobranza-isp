import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';

@Controller('health')
export class SaludController {
  @Public()
  @Get()
  verificar(): { status: string } {
    return { status: 'ok' };
  }
}

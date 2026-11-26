import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class SaludController {
  @Get()
  verificar(): { status: string } {
    return { status: 'ok' };
  }
}

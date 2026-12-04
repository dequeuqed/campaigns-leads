import { Controller, Get } from '@nestjs/common';

@Controller('debug')
export class DebugController {
  @Get('error')
  throwError(): never {
    throw new Error('Deliberate error to test monitoring and alerts');
  }
}

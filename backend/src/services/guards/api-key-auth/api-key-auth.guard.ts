import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ApiKeyAuthGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request: Request = context.switchToHttp().getRequest();

    if (!request) {
      throw new BadRequestException();
    }
    const suppliedKey = request.headers['x-api-key'];
    const compareApiKey = this.configService.get('STS_API_KEY', null);
    if (!compareApiKey) {
      throw new UnauthorizedException({
        messages: ['NO_ENV_API_KEY_SERVER_TO_SERVER'],
      });
    }
    if (suppliedKey !== compareApiKey) {
      throw new UnauthorizedException({
        messages: ['NO_VALID_API_KEY'],
      });
    }
    return true;
  }
}

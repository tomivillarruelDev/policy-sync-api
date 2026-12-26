import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { User } from '../entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Injectable, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly configService: ConfigService,
  ) {
    super({
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    });
  }

  async validate(payload: JwtPayload): Promise<User> {
    const { id, iat } = payload;

    const user = await this.userRepository.findOne({
      where: { id },
      select: { id: true, email: true, fullName: true, isActive: true, roles: true, agentId: true, passwordChangedAt: true },
    });

    if (!user) {
      throw new UnauthorizedException('Token not valid');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User is inactive, talk to an admin');
    }
    const { passwordChangedAt, ...session } = user;
    if (passwordChangedAt && (iat ?? 0) < Math.floor(passwordChangedAt.getTime() / 1000)) {
      throw new UnauthorizedException('SESSION_EXPIRED');
    }
    return session as User; //Lo asigna a req.user
  }
}

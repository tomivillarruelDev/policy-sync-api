/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { RegisterDto } from './dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload } from './interfaces';
import { Role } from './access';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) { }

  async register(registerDto: RegisterDto) {
    try {
      const { email, password, fullName } = registerDto;

      // Crear el usuario
      // La primera cuenta es la del dueño; las demás esperan que un
      // administrador las apruebe y les dé un rol.
      const isFirst = !(await this.userRepository.exists());
      const user = this.userRepository.create({
        email: email.toLowerCase(),
        password,
        fullName,
        isActive: isFirst,
        roles: [isFirst ? Role.ADMIN : Role.AGENT],
      });

      await this.userRepository.save(user);

      // Eliminar la contraseña del objeto de respuesta
      const { password: _, ...userWithoutPassword } = user;
      if (!user.isActive) return { ...userWithoutPassword, pending: true };

      return {
        ...userWithoutPassword,
        token: this.getJwtToken({ id: user.id, email: user.email }),
      };
    } catch (error) {
      this.handleDBErrors(error);
    }
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // Buscar usuario por email
    const user = await this.userRepository.findOne({
      where: { email: email.toLowerCase() },
      select: { id: true, email: true, fullName: true, isActive: true, roles: true, agentId: true, password: true },
    });

    if (!user) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    if (!(await user.comparePassword(password))) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }
    if (!user.isActive) throw new UnauthorizedException('ACCOUNT_NOT_ACTIVE');

    const { password: _, ...userWithoutPassword } = user;

    return {
      ...userWithoutPassword,
      token: this.getJwtToken({ id: user.id, email: user.email }),
    };
  }

  async refreshToken(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) { 
      throw new UnauthorizedException('User not found');
    }

    const { password: _, ...userWithoutPassword } = user;

    return {
      ...userWithoutPassword,
      token: this.getJwtToken({ id: user.id, email: user.email }),
    };
  }

  /** Cierra las demás sesiones y devuelve un token para seguir en ésta. */
  async changePassword(userId: string, { currentPassword, password }: ChangePasswordDto) {
    const user = await this.userRepository.findOneOrFail({
      where: { id: userId },
      select: { id: true, email: true, password: true },
    });
    if (!(await user.comparePassword(currentPassword))) throw new BadRequestException('WRONG_CURRENT_PASSWORD');
    if (currentPassword === password) throw new BadRequestException('SAME_PASSWORD');

    user.password = password;
    user.passwordChangedAt = new Date();
    await this.userRepository.save(user);
    return { token: this.getJwtToken({ id: user.id, email: user.email }) };
  }

  logout(userId: string) {
    // En un sistema JWT puro, el logout se maneja del lado del cliente
    // eliminando el token almacenado

    return {
      success: true,
      message: 'Session successfully closed',
    };
  }

  private getJwtToken(payload: JwtPayload) {
    return this.jwtService.sign(payload);
  }

  private handleDBErrors(error: any): never {
    if (error.code === '23505') {
      // PostgreSQL unique violation
      throw new BadRequestException('EMAIL_ALREADY_EXISTS');
    }
    console.error(error);
    throw new InternalServerErrorException(
      'Error creating user - Check server logs',
    );
  }
}

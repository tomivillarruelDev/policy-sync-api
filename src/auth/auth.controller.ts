import { Body, Controller, Get, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { GetUser } from './decorators';
import { User } from './entities/user.entity';
import { Public } from './decorators/public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Public()
  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Get('refresh')
  async refreshToken(@GetUser('id') userId: string) {
    return await this.authService.refreshToken(userId);
  }

  @Post('password')
  changePassword(@GetUser('id') userId: string, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(userId, dto);
  }

  @Post('logout')
  logout(@GetUser('id') userId: string) {
    return this.authService.logout(userId);
  }

  @Get('me')
  getProfile(
    @GetUser()
    user: User,
  ) {
    return user;
  }
}

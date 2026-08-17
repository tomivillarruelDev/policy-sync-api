import { Body, Controller, Get, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto';
import { Auth, GetUser } from './decorators';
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

  @Auth()
  @Get('refresh')
  async refreshToken(@GetUser('id') userId: string) {
    return await this.authService.refreshToken(userId);
  }

  @Auth()
  @Post('logout')
  logout(@GetUser('id') userId: string) {
    return this.authService.logout(userId);
  }

  @Get('private')
  @Auth()
  testingPrivateRoute(
    @GetUser()
    user: User,
  ) {
    return {
      ok: true,
      message: 'Hello world from private route',
      user,
    };
  }

  @Get('me')
  @Auth()
  getProfile(
    @GetUser()
    user: User,
  ) {
    return user;
  }
}

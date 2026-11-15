import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthProvider } from '../users/entities/auth-account.entity';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsersService } from '../users/user.service';
import { UserEntity } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import {
  AuthResponseDto,
  CurrentUserResponseDto,
  RefreshResponseDto,
} from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import type { AuthTokenResponse } from './types/jwt-payload.type';
import {
  ConfirmEmailDto,
  ResendEmailCodeDto,
  VerifyEmailDto,
} from './dto/verify-email.dto';
import { FacebookLoginDto } from './dto/facebook-login.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';
import { StaffLoginDto } from './dto/staff-login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { UserDetailResponseDto } from '../users/dto/user-response.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  // ==========================================================================
  // PUBLIC ENDPOINTS (no auth required)
  // ==========================================================================

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new customer account (email + password)',
    description:
      'Creates a customer account. Always creates role="customer". For staff/admin, admin must use POST /api/users.',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({
    status: 201,
    description:
      'Account created and a verification code emailed. No tokens — confirm via POST /auth/email/confirm.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email or phone already registered',
  })
  async register(@Body() dto: RegisterDto): Promise<{
    requiresVerification: true;
    email: string;
    emailSent: boolean;
  }> {
    return this.authService.register(dto);
  }

  @Public()
  @Post('email/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resend the verification code to an unverified account',
  })
  @ApiBody({ type: ResendEmailCodeDto })
  @ApiResponse({ status: 200 })
  async resendEmailCode(
    @Body() dto: ResendEmailCodeDto,
  ): Promise<{ sent: true }> {
    return this.authService.resendEmailVerification(dto.email);
  }

  @Public()
  @Post('email/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirm the emailed code and sign in',
    description: 'Marks the email verified and returns tokens.',
  })
  @ApiBody({ type: ConfirmEmailDto })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 400, description: 'Incorrect or expired code' })
  async confirmEmail(@Body() dto: ConfirmEmailDto) {
    const { user, tokens } = await this.authService.confirmEmail(
      dto.email,
      dto.code,
    );
    const userResponse = await this.usersService.findOne(user.id);
    return {
      user: userResponse.data,
      tokens,
    };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login with email + password',
    description:
      "Works for all roles. Returns JWT that includes the user's role.",
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({
    status: 403,
    description:
      'code=EMAIL_NOT_VERIFIED — a fresh code was emailed; confirm via POST /auth/email/confirm',
  })
  async login(@Body() dto: LoginDto) {
    const { user, tokens } = await this.authService.login(dto);
    const userResponse = await this.usersService.findOne(user.id);
    return {
      user: userResponse.data,
      tokens,
    };
  }

  @Public()
  @Post('staff/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Dashboard login with username + password (staff only)',
    description:
      'For cashier/manager/admin accounts created by an admin. Customers are rejected.',
  })
  @ApiBody({ type: StaffLoginDto })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid username or password' })
  async staffLogin(@Body() dto: StaffLoginDto, @Req() req: Request) {
    const { user, tokens } = await this.authService.staffLogin(dto, req);
    const userResponse = await this.usersService.findOne(user.id);
    return {
      user: userResponse.data,
      tokens,
    };
  }

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login or signup with Google',
    description:
      'Client-side OAuth. Frontend gets Google ID token, sends it here. First-time users auto-registered as customers.',
  })
  @ApiBody({ type: GoogleLoginDto })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid Google ID token' })
  async googleLogin(@Body() dto: GoogleLoginDto) {
    const { user, tokens, isNewUser } =
      await this.authService.loginWithGoogle(dto);
    const userResponse = await this.usersService.findOne(user.id);
    return {
      user: userResponse.data,
      tokens,
      isNewUser,
    };
  }

  @Public()
  @Post('facebook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login or signup with Facebook',
    description:
      'Client-side popup login. Frontend gets a Facebook user access token and sends it here; we verify it with Facebook. First-time users auto-registered as customers.',
  })
  @ApiBody({ type: FacebookLoginDto })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid Facebook token' })
  async facebookLogin(@Body() dto: FacebookLoginDto) {
    const { user, tokens, isNewUser } =
      await this.authService.loginWithFacebook(dto);
    const userResponse = await this.usersService.findOne(user.id);
    return { user: userResponse.data, tokens, isNewUser };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token',
    description:
      'Exchange a refresh token for a new access+refresh token pair.',
  })
  @ApiBody({ type: RefreshTokenDto })
  @ApiResponse({ status: 200, type: RefreshResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  async refresh(@Body() dto: RefreshTokenDto) {
    const tokens = await this.authService.refresh(dto);
    return { tokens };
  }

  // ==========================================================================
  // AUTHENTICATED ENDPOINTS (global JwtAuthGuard applies)
  // ==========================================================================

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Logout from all devices',
    description: 'Invalidates ALL tokens for this user (on any device).',
  })
  @ApiResponse({ status: 200 })
  async logout(@CurrentUser('id') userId: string): Promise<{ ok: true }> {
    await this.authService.logout(userId);
    return { ok: true };
  }

  @ApiBearerAuth()
  @Get('me')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get current user profile',
    description:
      "Returns the logged-in user's full profile including linked providers and isProfileComplete flag.",
  })
  @ApiResponse({ status: 200, type: UserDetailResponseDto })
  async me(@CurrentUser() user: UserEntity): Promise<CurrentUserResponseDto> {
    const result = await this.usersService.findOne(user.id);
    return { data: result.data };
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Change your password',
    description:
      'Requires current password. All existing tokens are invalidated on success.',
  })
  @ApiBody({ type: ChangePasswordDto })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 401, description: 'Current password incorrect' })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ ok: true; tokens: AuthTokenResponse }> {
    const tokens = await this.authService.changePassword(userId, dto);
    return { ok: true, tokens };
  }

  @Post('email/send-code')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Email a 6-digit verification code to yourself' })
  @ApiResponse({ status: 200 })
  async sendEmailCode(
    @CurrentUser('id') userId: string,
  ): Promise<{ sent: true }> {
    return this.authService.sendEmailVerification(userId);
  }

  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify your email with the code' })
  @ApiBody({ type: VerifyEmailDto })
  @ApiResponse({ status: 200 })
  async verifyEmail(
    @CurrentUser('id') userId: string,
    @Body() dto: VerifyEmailDto,
  ): Promise<{ verified: true }> {
    return this.authService.verifyEmail(userId, dto.code);
  }

  @Delete('providers/:provider')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Disconnect a linked sign-in method (never the last one)',
  })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 400, description: 'Cannot remove your only method' })
  async disconnectProvider(
    @CurrentUser('id') userId: string,
    @Param('provider') provider: string,
  ): Promise<{ ok: true }> {
    const valid: AuthProvider[] = ['email', 'google', 'facebook', 'telegram'];
    if (!valid.includes(provider as AuthProvider)) {
      throw new BadRequestException('Unknown provider');
    }
    await this.usersService.unlinkProvider(userId, provider as AuthProvider);
    return { ok: true };
  }

  @Post('google/link')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Link a Google account to the current user' })
  @ApiBody({ type: GoogleLoginDto })
  async linkGoogle(
    @CurrentUser('id') userId: string,
    @Body() dto: GoogleLoginDto,
  ): Promise<{ ok: true }> {
    await this.authService.linkGoogle(userId, dto);
    return { ok: true };
  }

  @Post('facebook/link')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Link a Facebook account to the current user' })
  @ApiBody({ type: FacebookLoginDto })
  async linkFacebook(
    @CurrentUser('id') userId: string,
    @Body() dto: FacebookLoginDto,
  ): Promise<{ ok: true }> {
    await this.authService.linkFacebook(userId, dto);
    return { ok: true };
  }

  // Telegram login/link routes are disabled for now (service logic kept).
}

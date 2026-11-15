import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, ValidateIf } from 'class-validator';

/**
 * Google sign-in from the client: either an ID token (Google's own button /
 * One Tap) or an access token (our styled button via @react-oauth/google's
 * popup). Both are verified with Google before we issue our own JWTs.
 */
export class GoogleLoginDto {
  @ApiPropertyOptional({
    description: "Google ID token (Google's sign-in button)",
    example: 'eyJhbGciOiJSUzI1NiIs...',
  })
  @ValidateIf((o: GoogleLoginDto) => !o.accessToken)
  @IsString()
  @IsNotEmpty()
  idToken?: string;

  @ApiPropertyOptional({
    description: 'Google OAuth access token (popup sign-in)',
    example: 'ya29.a0Af...',
  })
  @ValidateIf((o: GoogleLoginDto) => !o.idToken)
  @IsString()
  @IsNotEmpty()
  accessToken?: string;
}

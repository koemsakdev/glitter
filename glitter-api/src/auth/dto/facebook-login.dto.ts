import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

/** Facebook sign-in from the client: the user access token from the popup. */
export class FacebookLoginDto {
  @ApiProperty({
    description: 'Facebook user access token (Facebook login popup)',
    example: 'EAAG...',
  })
  @IsString()
  @IsNotEmpty()
  accessToken!: string;
}

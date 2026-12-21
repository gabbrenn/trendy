import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message: 'Please provide a valid phone number in international format (e.g., +250788123456).',
  })
  phone?: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(128, { message: 'Password must not exceed 128 characters.' })
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;
}

export class LoginDto {
  @IsString()
  @MinLength(3, { message: 'Email or phone number is required.' })
  @MaxLength(255)
  identifier!: string;

  @IsString()
  @MinLength(1, { message: 'Password is required.' })
  @MaxLength(128)
  password!: string;
}

export class ForgotPasswordDto {
  @IsString()
  @MinLength(3, { message: 'Email or phone number is required.' })
  @MaxLength(255)
  identifier!: string;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(6, { message: 'Reset token is required.' })
  @MaxLength(256)
  token!: string;

  @IsString()
  @MinLength(8, { message: 'New password must be at least 8 characters long.' })
  @MaxLength(128)
  newPassword!: string;
}

export class VerifyEmailRequestDto {
  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email?: string;
}

export class VerifyEmailConfirmDto {
  @IsString()
  @MinLength(6, { message: 'Verification token is required.' })
  @MaxLength(256)
  token!: string;
}

export class VerifyPhoneRequestDto {
  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message: 'Please provide a valid phone number in international format.',
  })
  phone?: string;
}

export class VerifyPhoneConfirmDto {
  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/)
  phone?: string;

  @IsString()
  @MinLength(4, { message: 'Verification code is required.' })
  @MaxLength(16)
  code!: string;
}

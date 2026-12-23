import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class StartMarketplaceConversationDto {
  @IsOptional()
  @IsUUID('4')
  productId?: string;

  @IsOptional()
  @IsUUID('4')
  sellerId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  initialMessage?: string;
}

export class StartGuestConversationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  guestName!: string;

  @IsEmail()
  @MaxLength(255)
  guestEmail!: string;

  @IsOptional()
  @IsUUID('4')
  productId?: string;

  @IsOptional()
  @IsUUID('4')
  sellerId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  initialMessage!: string;
}

export class RequestGuestRecoveryDto {
  @IsEmail()
  @MaxLength(255)
  email!: string;
}

export class RedeemGuestRecoveryDto {
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  token!: string;
}

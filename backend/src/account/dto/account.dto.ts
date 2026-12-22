import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(255)
  email?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message:
      'Phone number must be in valid international format (e.g. +250788123456).',
  })
  phone?: string | null;
}

export class CreateAddressDto {
  @IsString()
  @IsNotEmpty({ message: 'Address label is required (e.g. Home, Office).' })
  @MaxLength(64)
  label!: string;

  @IsString()
  @IsNotEmpty({ message: 'Recipient name is required.' })
  @MaxLength(120)
  recipientName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Phone number is required.' })
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message:
      'Phone number must be in valid international format (e.g. +250788123456).',
  })
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsString()
  @IsNotEmpty({ message: 'Province or city is required.' })
  @MaxLength(100)
  province!: string;

  @IsString()
  @IsNotEmpty({ message: 'District is required.' })
  @MaxLength(100)
  district!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sector?: string;

  @IsString()
  @IsNotEmpty({ message: 'Street address or house details are required.' })
  @MaxLength(255)
  streetAddress!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  deliveryInstructions?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  label?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  recipientName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message:
      'Phone number must be in valid international format (e.g. +250788123456).',
  })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  province?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  district?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sector?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  streetAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  deliveryInstructions?: string | null;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdatePreferencesDto {
  @IsOptional()
  @IsIn(['en', 'fr', 'rw'], {
    message: 'Language must be one of en, fr, or rw.',
  })
  preferredLanguage?: string;

  @IsOptional()
  @IsIn(['RWF', 'USD'], { message: 'Currency must be RWF or USD.' })
  currency?: string;

  @IsOptional()
  @IsBoolean()
  discreetPackaging?: boolean;

  @IsOptional()
  @IsBoolean()
  discreetBilling?: boolean;

  @IsOptional()
  @IsBoolean()
  emailNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  smsNotifications?: boolean;

  @IsOptional()
  @IsBoolean()
  marketingOptIn?: boolean;
}

export class AddWishlistItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  productId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  productSlug?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  productName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  productImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  categoryName?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceRwf?: number;
}

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Current password is required.' })
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: 'New password must be at least 8 characters long.' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'New password must include uppercase, lowercase, and a number.',
  })
  newPassword!: string;
}

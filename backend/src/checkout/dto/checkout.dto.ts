import { OrderStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CartItemInputDto } from '../../cart/dto/cart.dto';

export class DeliveryAddressInputDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  recipientName!: string;

  @IsString()
  @MinLength(7)
  @MaxLength(32)
  phone!: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  country?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  province!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  district!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sector?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(255)
  streetAddress!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  deliveryInstructions?: string;
}

export class GuestPreviewCheckoutDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CartItemInputDto)
  items!: CartItemInputDto[];
}

export class CreateOrderDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  idempotencyKey!: string;

  @IsOptional()
  @IsUUID('4')
  addressId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => DeliveryAddressInputDto)
  deliveryAddress?: DeliveryAddressInputDto;

  @IsOptional()
  @IsBoolean()
  discreetPackaging?: boolean;

  @IsOptional()
  @IsBoolean()
  discreetBilling?: boolean;
}

export class CreateGuestOrderDto {
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  idempotencyKey!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  guestName!: string;

  @IsEmail()
  @MaxLength(255)
  guestEmail!: string;

  @IsString()
  @MinLength(7)
  @MaxLength(32)
  guestPhone!: string;

  @ValidateNested()
  @Type(() => DeliveryAddressInputDto)
  deliveryAddress!: DeliveryAddressInputDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CartItemInputDto)
  items!: CartItemInputDto[];

  @IsOptional()
  @IsBoolean()
  discreetPackaging?: boolean;

  @IsOptional()
  @IsBoolean()
  discreetBilling?: boolean;
}

export class ListOrdersQueryDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

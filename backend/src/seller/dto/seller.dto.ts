import { SellerApplicationStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class SubmitSellerApplicationDto {
  @IsString()
  @IsNotEmpty({ message: 'Full name is required.' })
  @MaxLength(150)
  applicantFullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  businessName?: string;

  @IsString()
  @IsNotEmpty({ message: 'Proposed store name is required.' })
  @MinLength(2, { message: 'Store name must be at least 2 characters.' })
  @MaxLength(120)
  storeName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Store description is required.' })
  @MinLength(20, {
    message: 'Please provide at least 20 characters describing your store.',
  })
  @MaxLength(1000)
  storeDescription!: string;

  @IsString()
  @IsNotEmpty({ message: 'Business category is required.' })
  @MaxLength(100)
  businessCategory!: string;

  @IsEmail({}, { message: 'Please provide a valid contact email address.' })
  @MaxLength(255)
  contactEmail!: string;

  @IsString()
  @IsNotEmpty({ message: 'Contact phone number is required.' })
  @Matches(/^\+?[1-9]\d{7,14}$/, {
    message:
      'Phone number must be in valid international format (e.g. +250788123456).',
  })
  contactPhone!: string;

  @IsString()
  @IsNotEmpty({ message: 'City or province is required.' })
  @MaxLength(100)
  city!: string;

  @IsString()
  @IsNotEmpty({ message: 'District is required.' })
  @MaxLength(100)
  district!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  nationalIdOrTin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ReviewSellerApplicationsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsEnum(SellerApplicationStatus)
  status?: SellerApplicationStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class RejectSellerApplicationDto {
  @IsString()
  @IsNotEmpty({
    message: 'Please provide a reason for rejecting this application.',
  })
  @MinLength(5, { message: 'Rejection reason must be at least 5 characters.' })
  @MaxLength(1000)
  rejectionReason!: string;
}

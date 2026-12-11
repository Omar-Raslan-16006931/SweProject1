import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsMongoId, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export const FAVOURITE_TYPES = ['hotel', 'itinerary'] as const;

export class AddFavouriteDto {
  @ApiProperty({ enum: FAVOURITE_TYPES }) @IsIn(FAVOURITE_TYPES) type: 'hotel' | 'itinerary';
  @ApiProperty({ description: 'Hotel id or public itinerary id' }) @IsMongoId() targetId: string;
}

export class FavouritesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: FAVOURITE_TYPES }) @IsOptional() @IsIn(FAVOURITE_TYPES) type?: 'hotel' | 'itinerary';
}

import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { FavouritesService } from './favourites.service';
import { AddFavouriteDto, FAVOURITE_TYPES, FavouritesQueryDto } from './favourites.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { BadRequestException } from '@nestjs/common';

const checkType = (t: string) => {
  if (!(FAVOURITE_TYPES as readonly string[]).includes(t)) throw new BadRequestException({ message: 'type must be hotel or itinerary' });
  return t;
};

@ApiTags('Favourites (bonus)')
@ApiCookieAuth('access_token')
@Roles(Role.USER)
@Controller('favourites')
export class FavouritesController {
  constructor(private readonly service: FavouritesService) {}

  @Get()
  @ApiOperation({ summary: 'My saved hotels and public itineraries, newest first (BON-02)' })
  list(@Query() q: FavouritesQueryDto, @CurrentUser() user: AuthUser) {
    return this.service.list(user, q.page, q.type);
  }

  @Post()
  @ApiOperation({ summary: 'Save a hotel or a public itinerary; saving twice is harmless (BON-02)' })
  add(@Body() dto: AddFavouriteDto, @CurrentUser() user: AuthUser) {
    return this.service.add(dto, user);
  }

  @Get(':type/:targetId')
  @ApiParam({ name: 'type', enum: FAVOURITE_TYPES })
  @ApiOperation({ summary: 'Is this hotel / itinerary in my favourites? (BON-02)' })
  status(@Param('type') type: string, @Param('targetId', ParseObjectIdPipe) targetId: string, @CurrentUser() user: AuthUser) {
    return this.service.status(checkType(type), targetId, user);
  }

  @Delete(':type/:targetId')
  @ApiParam({ name: 'type', enum: FAVOURITE_TYPES })
  @ApiOperation({ summary: 'Remove from my favourites (BON-02)' })
  remove(@Param('type') type: string, @Param('targetId', ParseObjectIdPipe) targetId: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(checkType(type), targetId, user);
  }
}

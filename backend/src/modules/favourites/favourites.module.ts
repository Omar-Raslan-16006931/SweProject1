import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Favourite, FavouriteSchema } from './favourite.schema';
import { FavouritesService } from './favourites.service';
import { FavouritesController } from './favourites.controller';
import { HotelsModule } from '../hotels/hotels.module';
import { ItinerariesModule } from '../itineraries/itineraries.module';

/** BON-02 (bonus) */
@Module({
  imports: [HotelsModule, ItinerariesModule, MongooseModule.forFeature([{ name: Favourite.name, schema: FavouriteSchema }])],
  controllers: [FavouritesController],
  providers: [FavouritesService],
})
export class FavouritesModule {}

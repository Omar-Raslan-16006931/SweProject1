import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Favourite } from './favourite.schema';
import { Hotel } from '../hotels/schemas/hotel.schema';
import { Itinerary } from '../itineraries/schemas/itinerary.schema';
import { User, displayName } from '../users/schemas/user.schema';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { Visibility } from '../../common/enums';
import { isDuplicateKeyError, notFound } from '../../common/utils/errors';
import { paginateQuery } from '../../common/utils/pagination';
import { AddFavouriteDto } from './favourites.dto';

/**
 * BON-02 (bonus): save hotels and public itineraries. Only things the user can actually open can be saved;
 * items that later become unavailable (deactivated hotel, private or hidden itinerary) stay in the list,
 * marked unavailable, so the user understands why they cannot open them.
 */
@Injectable()
export class FavouritesService {
  constructor(
    @InjectModel(Favourite.name) private favourites: Model<Favourite>,
    @InjectModel(Hotel.name) private hotels: Model<Hotel>,
    @InjectModel(Itinerary.name) private itineraries: Model<Itinerary>,
    @InjectModel(User.name) private users: Model<User>,
  ) {}

  private async assertSaveable(dto: AddFavouriteDto) {
    if (dto.type === 'hotel') {
      if (!(await this.hotels.exists({ _id: dto.targetId, active: true }))) throw notFound('Hotel');
    } else if (!(await this.itineraries.exists({ _id: dto.targetId, visibility: Visibility.PUBLIC, hidden: false, authorDeactivated: false }))) {
      throw notFound('Public itinerary');
    }
  }

  async add(dto: AddFavouriteDto, user: AuthUser) {
    await this.assertSaveable(dto);
    try {
      await this.favourites.create({ user: user.id, type: dto.type, target: dto.targetId });
    } catch (e) {
      if (!isDuplicateKeyError(e)) throw e; // already saved: adding again is a no-op
    }
    return { saved: true, type: dto.type, targetId: dto.targetId };
  }

  async remove(type: string, targetId: string, user: AuthUser) {
    const r = await this.favourites.deleteOne({ user: user.id, type, target: new Types.ObjectId(targetId) });
    if (!r.deletedCount) throw notFound('Favourite');
    return { saved: false, type, targetId };
  }

  /** Which of these ids did I save (for heart buttons). */
  async status(type: string, targetId: string, user: AuthUser) {
    return { saved: !!(await this.favourites.exists({ user: user.id, type, target: new Types.ObjectId(targetId) })), type, targetId };
  }

  async list(user: AuthUser, page = 1, type?: string) {
    const filter: any = { user: new Types.ObjectId(user.id) };
    if (type) filter.type = type;
    const res = await paginateQuery(this.favourites, filter, page, { createdAt: -1 });
    const hotelIds = res.items.filter((f: any) => f.type === 'hotel').map((f: any) => f.target);
    const itIds = res.items.filter((f: any) => f.type === 'itinerary').map((f: any) => f.target);
    const [hotels, its] = await Promise.all([
      this.hotels.find({ _id: { $in: hotelIds } }).select('name cityId countryCode starClass avgRating ratingsCount photos active').lean(),
      this.itineraries.find({ _id: { $in: itIds } }).select('title countries dayCount startDate owner visibility hidden authorDeactivated').lean(),
    ]);
    const owners = await this.users.find({ _id: { $in: its.map((i) => i.owner) } }).select('name status').lean();
    const items = res.items.map((f: any) => {
      if (f.type === 'hotel') {
        const h = hotels.find((x) => String(x._id) === String(f.target));
        return {
          type: 'hotel', targetId: String(f.target), savedAt: f.createdAt, available: !!h?.active,
          hotel: h ? { id: String(h._id), name: h.name, cityId: h.cityId, countryCode: h.countryCode, starClass: h.starClass, averageRating: h.avgRating, ratingsCount: h.ratingsCount, photo: h.photos?.[0]?.url ?? null } : null,
        };
      }
      const it = its.find((x) => String(x._id) === String(f.target));
      const visible = !!it && it.visibility === Visibility.PUBLIC && !it.hidden && !it.authorDeactivated;
      const owner = it && owners.find((o) => String(o._id) === String(it.owner));
      return {
        type: 'itinerary', targetId: String(f.target), savedAt: f.createdAt, available: visible,
        itinerary: it && visible ? { id: String(it._id), title: it.title, countries: it.countries, dayCount: it.dayCount, startDate: it.startDate, author: displayName(owner) } : null,
      };
    });
    return { ...res, items };
  }
}

import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage, Types } from 'mongoose';
import { User } from '../users/schemas/user.schema';
import { Airline } from '../flights/schemas/airline.schema';
import { Hotel } from '../hotels/schemas/hotel.schema';
import { FlightBooking } from '../flight-bookings/schemas/flight-booking.schema';
import { HotelReservation } from '../hotel-bookings/schemas/hotel-reservation.schema';
import { AuthService } from '../auth/auth.service';
import { AuditAction, AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { AccountStatus, BookingStatus, BookingType, NotificationType, PLATFORM_CURRENCY, Role } from '../../common/enums';
import { notFound } from '../../common/utils/errors';
import { addDays, formatDateOnly, parseDateOnly, todayUtc } from '../../common/utils/dates';
import { paginateAggregate, paginateQuery } from '../../common/utils/pagination';
import { containsInsensitive } from '../../common/utils/regex';
import { AccountsQueryDto, AdminBookingsQueryDto, AnalyticsQueryDto, CreateModeratorDto } from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private users: Model<User>,
    @InjectModel(Airline.name) private airlines: Model<Airline>,
    @InjectModel(Hotel.name) private hotels: Model<Hotel>,
    @InjectModel(FlightBooking.name) private flightBookings: Model<FlightBooking>,
    @InjectModel(HotelReservation.name) private hotelReservations: Model<HotelReservation>,
    private auth: AuthService,
    private audit: AuditService,
    private notifications: NotificationsService,
  ) {}

  private account(u: any) {
    return {
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      registeredAt: u.createdAt,
      airlineId: u.airline ? String(u.airline) : null,
      hotelId: u.hotel ? String(u.hotel) : null,
      mustChangePassword: !!u.mustChangePassword,
    };
  }

  /** ACC-13 */
  async createModerator(dto: CreateModeratorDto, admin: AuthUser) {
    if (await this.users.exists({ email: dto.email })) {
      throw new ConflictException({ message: 'This email is already registered', errors: [{ field: 'email', messages: ['This email is already registered'] }] });
    }
    const isAirline = dto.role === Role.AIRLINE_MODERATOR;
    const provider = isAirline ? await this.airlines.findById(dto.providerId).lean() : await this.hotels.findById(dto.providerId).lean();
    if (!provider) throw new BadRequestException({ message: `${isAirline ? 'Airline' : 'Hotel'} not found`, field: 'providerId' });
    const u = await this.users.create({
      name: dto.name,
      email: dto.email,
      passwordHash: await AuthService.hashPassword(dto.temporaryPassword),
      role: dto.role,
      mustChangePassword: true,
      ...(isAirline ? { airline: provider._id } : { hotel: provider._id }),
    });
    await this.audit.log(admin.id, AuditAction.MODERATOR_CREATED, 'user', String(u._id), {
      role: dto.role, providerId: dto.providerId, providerName: provider.name,
    });
    return this.account(u);
  }

  /** ACC-14 */
  async accounts(q: AccountsQueryDto) {
    const filter: any = {};
    if (q.role) filter.role = q.role;
    if (q.status) filter.status = q.status;
    if (q.q?.trim()) {
      const rx = containsInsensitive(q.q);
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const res = await paginateQuery(this.users, filter, q.page, { createdAt: -1 });
    return { ...res, items: res.items.map((u) => this.account(u)) };
  }

  private async getAccount(id: string) {
    const u = await this.users.findById(id);
    if (!u) throw notFound('Account');
    return u;
  }

  /** ACC-15 (moderators) / ACC-16 (registered users) */
  async suspend(id: string, admin: AuthUser) {
    this.auth.assertNotSelf(admin.id, id);
    const u = await this.getAccount(id);
    if (u.role === Role.ADMIN) throw new BadRequestException({ message: 'Admin accounts cannot be suspended' });
    if (u.status !== AccountStatus.ACTIVE) throw new ConflictException({ message: `Account is ${u.status}; only active accounts can be suspended` });
    u.status = AccountStatus.SUSPENDED;
    u.suspendedAt = new Date();
    await u.save();
    await this.auth.revokeAllSessions(u._id);
    await this.audit.log(admin.id, AuditAction.ACCOUNT_SUSPENDED, 'user', id, { role: u.role, email: u.email });
    await this.notifications.notify(u._id, NotificationType.ACCOUNT_SUSPENDED, 'Account suspended', 'Your account has been suspended by an administrator.');
    return this.account(u);
  }

  async reactivate(id: string, admin: AuthUser) {
    const u = await this.getAccount(id);
    if (u.status !== AccountStatus.SUSPENDED) throw new ConflictException({ message: `Account is ${u.status}; only suspended accounts can be reactivated` });
    u.status = AccountStatus.ACTIVE;
    u.suspendedAt = undefined;
    await u.save();
    await this.audit.log(admin.id, AuditAction.ACCOUNT_REACTIVATED, 'user', id, { role: u.role, email: u.email });
    await this.notifications.notify(u._id, NotificationType.ACCOUNT_REACTIVATED, 'Account reactivated', 'Your account has been reactivated by an administrator.');
    return this.account(u);
  }

  /** ACC-07a */
  async resetPassword(id: string, temporaryPassword: string, admin: AuthUser) {
    this.auth.assertNotSelf(admin.id, id);
    const u = await this.getAccount(id);
    if (u.role === Role.ADMIN) throw new BadRequestException({ message: "Admin passwords cannot be reset through this endpoint" });
    u.passwordHash = await AuthService.hashPassword(temporaryPassword);
    u.mustChangePassword = true;
    u.failedLoginAttempts = 0;
    u.lockUntil = undefined;
    await u.save();
    await this.auth.revokeAllSessions(u._id);
    await this.audit.log(admin.id, AuditAction.PASSWORD_RESET, 'user', id, { email: u.email });
    return { id, mustChangePassword: true, message: 'Temporary password set. The account must choose a new password at next login.' };
  }

  /** ACC-15: deactivate / reactivate a hotel or airline. */
  async setProviderActive(type: 'airline' | 'hotel', id: string, active: boolean, admin: AuthUser) {
    const model: Model<any> = type === 'airline' ? this.airlines : this.hotels;
    const p = await model.findById(id);
    if (!p) throw notFound(type === 'airline' ? 'Airline' : 'Hotel');
    if (p.active === active) throw new ConflictException({ message: `${p.name} is already ${active ? 'active' : 'deactivated'}` });
    p.active = active;
    await p.save();
    await this.audit.log(admin.id, active ? AuditAction.PROVIDER_REACTIVATED : AuditAction.PROVIDER_DEACTIVATED, type, id, { name: p.name });
    // Affected parties (ACC-15): the provider's moderators and every user holding a Confirmed booking with it.
    const moderators = await this.users.find(type === 'airline' ? { airline: p._id } : { hotel: p._id }).select('_id').lean();
    const bookingModel: Model<any> = type === 'airline' ? this.flightBookings : this.hotelReservations;
    const bookingFilter = type === 'airline'
      ? { 'segments.airline': p._id, status: BookingStatus.CONFIRMED }
      : { hotel: p._id, status: BookingStatus.CONFIRMED };
    const customerIds: Types.ObjectId[] = await bookingModel.distinct('user', bookingFilter);
    const recipients = [...new Map([...moderators.map((m) => m._id), ...customerIds].map((x) => [String(x), x])).values()];
    await this.notifications.notifyMany(
      recipients,
      active ? NotificationType.PROVIDER_REACTIVATED : NotificationType.PROVIDER_DEACTIVATED,
      `${p.name} ${active ? 'reactivated' : 'deactivated'}`,
      active
        ? `${p.name} has been reactivated; its listings are visible and bookable again.`
        : `${p.name} has been deactivated by an administrator; its listings are hidden from search and cannot be booked. Existing Confirmed bookings remain valid.`,
      { providerType: type, providerId: id },
    );
    return { id, type, name: p.name, active: p.active };
  }

  async providers(type: 'airline' | 'hotel', page = 1, q?: string) {
    const model: Model<any> = type === 'airline' ? this.airlines : this.hotels;
    const filter: any = q?.trim() ? { name: containsInsensitive(q) } : {};
    const res = await paginateQuery(model, filter, page, { name: 1 });
    return {
      ...res,
      items: res.items.map((p: any) => ({
        id: String(p._id), name: p.name, active: p.active,
        ...(type === 'airline' ? { code: p.code } : { cityId: p.cityId, countryCode: p.countryCode, starClass: p.starClass }),
      })),
    };
  }

  /** ACC-17: read-only list of all flight and hotel bookings. */
  async bookings(q: AdminBookingsQueryDto) {
    const dateFilter: any = {};
    if (q.from && q.to && parseDateOnly(q.from, 'from') > parseDateOnly(q.to, 'to')) {
      throw new BadRequestException({ message: '"from" cannot be after "to"', field: 'from' });
    }
    if (q.from) dateFilter.$gte = parseDateOnly(q.from, 'from');
    if (q.to) dateFilter.$lt = addDays(parseDateOnly(q.to, 'to'), 1);
    const statusMatch = q.status ? { status: q.status } : {};

    const flightPipe: PipelineStage[] = [
      { $match: { ...statusMatch, ...(Object.keys(dateFilter).length ? { travelDate: dateFilter } : {}) } },
      { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
      { $lookup: { from: 'airlines', localField: 'segments.0.airline', foreignField: '_id', as: 'p' } },
      {
        $project: {
          type: { $literal: BookingType.FLIGHT }, reference: 1, status: 1, amount: '$total', currency: 1,
          date: '$travelDate', endDate: '$lastDepartureTime', createdAt: 1,
          user: { $let: { vars: { x: { $first: '$u' } }, in: { id: '$$x._id', name: '$$x.name', email: '$$x.email' } } },
          provider: { $let: { vars: { x: { $first: '$p' } }, in: { id: '$$x._id', name: '$$x.name' } } },
          detail: { $reduce: { input: '$segments', initialValue: '', in: { $concat: ['$$value', { $cond: [{ $eq: ['$$value', ''] }, '', ' / '] }, '$$this.flightNumber'] } } },
        },
      },
    ];
    const hotelPipe: PipelineStage[] = [
      { $match: { ...statusMatch, ...(Object.keys(dateFilter).length ? { checkIn: dateFilter } : {}) } },
      { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
      { $lookup: { from: 'hotels', localField: 'hotel', foreignField: '_id', as: 'p' } },
      {
        $project: {
          type: { $literal: BookingType.HOTEL }, reference: 1, status: 1, amount: '$total', currency: 1,
          date: '$checkIn', endDate: '$checkOut', createdAt: 1,
          user: { $let: { vars: { x: { $first: '$u' } }, in: { id: '$$x._id', name: '$$x.name', email: '$$x.email' } } },
          provider: { $let: { vars: { x: { $first: '$p' } }, in: { id: '$$x._id', name: '$$x.name' } } },
          detail: { $concat: [{ $toString: { $size: '$rooms' } }, ' room(s)'] },
        },
      },
    ];

    let base: Model<any>;
    let pipeline: PipelineStage[];
    if (q.type === BookingType.FLIGHT) {
      base = this.flightBookings;
      pipeline = [...flightPipe];
    } else if (q.type === BookingType.HOTEL) {
      base = this.hotelReservations;
      pipeline = [...hotelPipe];
    } else {
      base = this.flightBookings;
      pipeline = [...flightPipe, { $unionWith: { coll: 'hotel_reservations', pipeline: hotelPipe as any } }];
    }
    pipeline.push({ $sort: { date: -1, createdAt: -1, _id: 1 } }); // _id: stable order across pages (GEN-05)
    const res = await paginateAggregate(base, pipeline, q.page);
    return {
      ...res,
      items: res.items.map((b: any) => ({
        id: String(b._id), type: b.type, reference: b.reference ?? null, status: b.status,
        user: b.user?.id ? { id: String(b.user.id), name: b.user.name, email: b.user.email } : null,
        provider: b.provider?.id ? { id: String(b.provider.id), name: b.provider.name } : null,
        detail: b.detail,
        dates: { start: b.type === BookingType.HOTEL ? formatDateOnly(b.date) : b.date, end: b.type === BookingType.HOTEL ? formatDateOnly(b.endDate) : b.endDate },
        amount: b.amount, currency: b.currency, createdAt: b.createdAt,
      })),
    };
  }

  isValidId(id: string) {
    return Types.ObjectId.isValid(id);
  }

  // ------------------------------------------------------------------ BON-01 (bonus): analytics per provider

  /**
   * Bookings and revenue per airline and per hotel for a period. A booking counts in the period in which it was
   * paid (confirmedAt); refunds count in the period in which they were issued. Amounts are in the platform currency.
   * A round trip on two airlines is split by segment (each airline gets its own fare and baggage fees).
   */
  async analytics(q: AnalyticsQueryDto) {
    const today = todayUtc();
    const to = q.to ? parseDateOnly(q.to, 'to') : today;
    const from = q.from ? parseDateOnly(q.from, 'from') : addDays(to, -29);
    if (from > to) throw new BadRequestException({ message: '"from" must be on or before "to"', code: 'VALIDATION_ERROR' });
    if ((to.getTime() - from.getTime()) / 86400000 > 366) throw new BadRequestException({ message: 'The period can be at most one year' });
    const range = { $gte: from, $lt: addDays(to, 1) };
    const round = (n: number) => Math.round(n * 100) / 100;

    const flightRows = await this.flightBookings.aggregate([
      { $match: { confirmedAt: range } },
      { $unwind: '$segments' },
      {
        $group: {
          _id: '$segments.airline',
          bookings: { $addToSet: '$_id' },
          cancelled: { $addToSet: { $cond: [{ $eq: ['$status', BookingStatus.CANCELLED] }, '$_id', null] } },
          seats: { $sum: '$segments.seats' },
          revenue: { $sum: { $add: ['$segments.fare', '$segments.baggageFee'] } },
        },
      },
    ]);
    const hotelRows = await this.hotelReservations.aggregate([
      { $match: { confirmedAt: range } },
      {
        $group: {
          _id: '$hotel',
          bookings: { $sum: 1 },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', BookingStatus.CANCELLED] }, 1, 0] } },
          nights: { $sum: { $multiply: ['$nights', { $size: '$rooms' }] } },
          revenue: { $sum: '$total' },
        },
      },
    ]);

    // Refunds issued in the period (not failed), attributed to the booking's provider (outbound airline for flights).
    const refunds = await this.flightBookings.db
      .collection('refunds')
      .find({ createdAt: range, status: { $ne: 'Failed' } })
      .project({ bookingType: 1, booking: 1, amount: 1 })
      .toArray();
    const refundBy = new Map<string, number>();
    const fbIds = refunds.filter((r) => r.bookingType === BookingType.FLIGHT).map((r) => r.booking);
    const hrIds = refunds.filter((r) => r.bookingType === BookingType.HOTEL).map((r) => r.booking);
    const [fbs, hrs] = await Promise.all([
      this.flightBookings.find({ _id: { $in: fbIds } }).select('segments.airline segments.direction').lean(),
      this.hotelReservations.find({ _id: { $in: hrIds } }).select('hotel').lean(),
    ]);
    for (const r of refunds) {
      let key: string | undefined;
      if (r.bookingType === BookingType.FLIGHT) {
        const b: any = fbs.find((x) => String(x._id) === String(r.booking));
        const seg = b?.segments?.find((s: any) => s.direction === 'outbound') ?? b?.segments?.[0];
        key = seg ? `airline:${seg.airline}` : undefined;
      } else {
        const h = hrs.find((x) => String(x._id) === String(r.booking));
        key = h ? `hotel:${h.hotel}` : undefined;
      }
      if (key) refundBy.set(key, (refundBy.get(key) ?? 0) + r.amount);
    }

    const airlineIds = new Set([...flightRows.map((r) => String(r._id)), ...[...refundBy.keys()].filter((k) => k.startsWith('airline:')).map((k) => k.slice(8))]);
    const hotelIds = new Set([...hotelRows.map((r) => String(r._id)), ...[...refundBy.keys()].filter((k) => k.startsWith('hotel:')).map((k) => k.slice(6))]);
    const [airlines, hotels] = await Promise.all([
      this.airlines.find({ _id: { $in: [...airlineIds] } }).select('name code active').lean(),
      this.hotels.find({ _id: { $in: [...hotelIds] } }).select('name cityId active').lean(),
    ]);

    const airlineStats = [...airlineIds].map((id) => {
      const row: any = flightRows.find((r) => String(r._id) === id);
      const a = airlines.find((x) => String(x._id) === id);
      const revenue = round(row?.revenue ?? 0);
      const refunded = round(refundBy.get(`airline:${id}`) ?? 0);
      return {
        id, name: a?.name ?? 'Deleted airline', code: a?.code ?? null, active: a?.active ?? false,
        bookings: row?.bookings.length ?? 0, cancelled: (row?.cancelled ?? []).filter(Boolean).length, seats: row?.seats ?? 0,
        revenue, refunds: refunded, net: round(revenue - refunded),
      };
    });
    const hotelStats = [...hotelIds].map((id) => {
      const row: any = hotelRows.find((r) => String(r._id) === id);
      const h = hotels.find((x) => String(x._id) === id);
      const revenue = round(row?.revenue ?? 0);
      const refunded = round(refundBy.get(`hotel:${id}`) ?? 0);
      return {
        id, name: h?.name ?? 'Deleted hotel', cityId: h?.cityId ?? null, active: h?.active ?? false,
        bookings: row?.bookings ?? 0, cancelled: row?.cancelled ?? 0, roomNights: row?.nights ?? 0,
        revenue, refunds: refunded, net: round(revenue - refunded),
      };
    });
    const byNet = (a: { net: number }, b: { net: number }) => b.net - a.net;
    const sum = (xs: { revenue: number; refunds: number; bookings: number }[]) => ({
      bookings: xs.reduce((s, x) => s + x.bookings, 0),
      revenue: round(xs.reduce((s, x) => s + x.revenue, 0)),
      refunds: round(xs.reduce((s, x) => s + x.refunds, 0)),
    });
    const fl = sum(airlineStats);
    const ho = sum(hotelStats);
    return {
      from: formatDateOnly(from),
      to: formatDateOnly(to),
      currency: PLATFORM_CURRENCY,
      totals: {
        flightBookings: fl.bookings,
        hotelBookings: ho.bookings,
        revenue: round(fl.revenue + ho.revenue),
        refunds: round(fl.refunds + ho.refunds),
        net: round(fl.revenue + ho.revenue - fl.refunds - ho.refunds),
      },
      airlines: airlineStats.sort(byNet),
      hotels: hotelStats.sort(byNet),
    };
  }
}

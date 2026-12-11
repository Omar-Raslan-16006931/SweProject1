import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

/** BON-02 (bonus): a hotel or public itinerary a user saved. */
@Schema({ collection: 'favourites', timestamps: { createdAt: true, updatedAt: false } })
export class Favourite {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true, index: true }) user: Types.ObjectId;
  @Prop({ required: true, enum: ['hotel', 'itinerary'] }) type: 'hotel' | 'itinerary';
  @Prop({ type: SchemaTypes.ObjectId, required: true }) target: Types.ObjectId;
  createdAt?: Date;
}
export const FavouriteSchema = SchemaFactory.createForClass(Favourite);
FavouriteSchema.index({ user: 1, type: 1, target: 1 }, { unique: true });

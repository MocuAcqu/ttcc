import mongoose, { Schema, Document } from 'mongoose';

// 抽獎中獎紀錄。phone 設為唯一，資料庫層級保證同一人不會中兩次獎。
export interface IWinner extends Document {
  prizeId: string;
  sponsor: string;
  prizeTitle: string;
  name: string;
  phone: string;
  drawnAt: Date;
}

const WinnerSchema: Schema = new Schema({
  prizeId: { type: String, required: true },
  sponsor: { type: String, required: true },
  prizeTitle: { type: String, required: true },
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true },
  drawnAt: { type: Date, default: Date.now },
});

export default mongoose.models.Winner || mongoose.model<IWinner>('Winner', WinnerSchema);

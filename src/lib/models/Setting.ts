import mongoose, { Schema, Document } from 'mongoose';

// 通用設定 (key-value)，目前用來存投票開放模式 (key: 'voteMode')
export interface ISetting extends Document {
  key: string;
  value: unknown;
  updatedAt: Date;
}

const SettingSchema: Schema = new Schema({
  key: { type: String, required: true, unique: true },
  value: { type: Schema.Types.Mixed },
  updatedAt: { type: Date, default: Date.now },
});

export default mongoose.models.Setting || mongoose.model<ISetting>('Setting', SettingSchema);

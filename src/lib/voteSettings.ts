// 伺服器端專用：讀寫資料庫中的投票開放模式
import dbConnect from '@/lib/mongodb';
import Setting from '@/lib/models/Setting';
import { getVoteStatus, isVoteMode, type VoteMode, type VoteStatus } from '@/lib/voteSchedule';

const KEY = 'voteMode';

export async function getVoteMode(): Promise<VoteMode> {
  await dbConnect();
  const doc = await Setting.findOne({ key: KEY }).lean<{ value?: unknown }>();
  return isVoteMode(doc?.value) ? doc.value : 'auto';
}

export async function setVoteMode(mode: VoteMode): Promise<void> {
  await dbConnect();
  await Setting.updateOne({ key: KEY }, { value: mode, updatedAt: new Date() }, { upsert: true });
}

export async function getCurrentVoteStatus(): Promise<VoteStatus> {
  return getVoteStatus(await getVoteMode());
}

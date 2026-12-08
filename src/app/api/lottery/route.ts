import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Vote from '@/lib/models/Vote';
import Winner from '@/lib/models/Winner';

// 抽獎人數統計 (只回傳數字，不含任何姓名或電話)
export async function GET() {
  try {
    await dbConnect();

    const voterPhones: string[] = await Vote.distinct('phone');
    const winnerCount = await Winner.countDocuments();

    return NextResponse.json({
      success: true,
      data: {
        totalVoters: voterPhones.length,
        winners: winnerCount,
        eligible: Math.max(0, voterPhones.length - winnerCount),
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: '讀取抽獎人數失敗' }, { status: 500 });
  }
}

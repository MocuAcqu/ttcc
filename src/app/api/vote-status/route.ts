import { NextResponse } from 'next/server';
import { VOTE_WINDOWS, getVoteStatus, isVoteMode } from '@/lib/voteSchedule';
import { getVoteMode, setVoteMode } from '@/lib/voteSettings';
import { requireAdmin } from '@/lib/adminAuth';

// GET：取得目前投票狀態 (所有人皆可讀取)
export async function GET() {
  try {
    const status = getVoteStatus(await getVoteMode());
    return NextResponse.json({ success: true, data: { ...status, windows: VOTE_WINDOWS, serverTime: Date.now() } });
  } catch (error) {
    return NextResponse.json({ success: false, message: '讀取投票狀態失敗' }, { status: 500 });
  }
}

// PUT：管理員切換投票模式，需在 header 帶 x-admin-password
export async function PUT(request: Request) {
  try {
    const denied = requireAdmin(request);
    if (denied) return denied;

    const { mode } = await request.json();
    if (!isVoteMode(mode)) {
      return NextResponse.json({ success: false, message: '模式錯誤' }, { status: 400 });
    }

    await setVoteMode(mode);
    return NextResponse.json({ success: true, data: { ...getVoteStatus(mode), windows: VOTE_WINDOWS, serverTime: Date.now() } });
  } catch (error) {
    return NextResponse.json({ success: false, message: '更新投票狀態失敗' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import dbConnect from '@/lib/mongodb';
import Vote from '@/lib/models/Vote';
import Winner from '@/lib/models/Winner';
import { requireAdmin, maskPhone } from '@/lib/adminAuth';

// 以下所有操作都包含中獎者個資，一律需要管理員密碼 (header: x-admin-password)

const formatTime = (d: Date) =>
  new Date(d).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false });

const csvCell = (v: string) => `"${String(v).replace(/"/g, '""')}"`;

// GET：中獎名單 (畫面用，電話隱碼)；?format=csv 匯出完整名單 (含完整電話，供聯絡領獎)
export async function GET(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  try {
    await dbConnect();
    const winners = await Winner.find({}).sort({ drawnAt: 1 }).lean<any[]>();

    if (new URL(request.url).searchParams.get('format') === 'csv') {
      const header = ['序號', '抽出時間', '贊助商', '獎品', '姓名', '電話'];
      // 電話寫成 ="0912..." 讓 Excel 當成文字，避免開頭的 0 被吃掉
      const rows = winners.map((w, i) => [String(i + 1), formatTime(w.drawnAt), w.sponsor, w.prizeTitle, w.name, `="${w.phone}"`]);
      // 開頭加 BOM，Excel 開啟中文才不會亂碼
      const csv = '﻿' + [header, ...rows]
        .map((r) => r.map(csvCell).join(','))
        .join('\r\n');
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const data = winners
      .slice()
      .reverse()
      .map((w) => ({
        id: String(w._id),
        prizeId: w.prizeId,
        sponsor: w.sponsor,
        prizeTitle: w.prizeTitle,
        name: w.name,
        phone: maskPhone(w.phone),
        time: formatTime(w.drawnAt),
      }));
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, message: '讀取中獎名單失敗' }, { status: 500 });
  }
}

// POST：抽出一位得獎者並寫入資料庫 (由伺服器亂數抽選，排除已中獎者)
export async function POST(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  try {
    await dbConnect();
    const { prizeId, sponsor, prizeTitle, totalCount } = await request.json();
    if (!prizeId || !sponsor || !prizeTitle || typeof totalCount !== 'number') {
      return NextResponse.json({ success: false, message: '獎項資料不完整' }, { status: 400 });
    }

    const drawnForPrize = await Winner.countDocuments({ prizeId });
    if (drawnForPrize >= totalCount) {
      return NextResponse.json({ success: false, message: '此獎項名額已抽完' }, { status: 409 });
    }

    // 最多重試 3 次：若同時有另一台電腦抽中同一人，唯一索引會擋下，換人重抽
    for (let attempt = 0; attempt < 3; attempt++) {
      const wonPhones = (await Winner.find({}, { phone: 1 }).lean<any[]>()).map((w) => w.phone);
      const eligible = await Vote.aggregate([
        { $match: { phone: { $nin: wonPhones } } },
        { $group: { _id: '$phone', name: { $first: '$name' } } },
      ]);

      if (eligible.length === 0) {
        return NextResponse.json({ success: false, message: '目前沒有符合資格的投票者可以抽獎了！' }, { status: 409 });
      }

      // 密碼學安全亂數，公平抽出一人
      const lucky = eligible[randomInt(eligible.length)];

      try {
        const winner = await Winner.create({ prizeId, sponsor, prizeTitle, name: lucky.name, phone: lucky._id });
        return NextResponse.json({
          success: true,
          data: {
            id: String(winner._id),
            prizeId,
            sponsor,
            prizeTitle,
            name: winner.name,
            phone: maskPhone(winner.phone),
            time: formatTime(winner.drawnAt),
          },
        }, { status: 201 });
      } catch (err: any) {
        if (err?.code !== 11000) throw err; // 11000 = 唯一索引衝突，重抽
      }
    }

    return NextResponse.json({ success: false, message: '抽獎衝突，請再按一次' }, { status: 409 });
  } catch (error) {
    return NextResponse.json({ success: false, message: '抽獎失敗，請稍後再試' }, { status: 500 });
  }
}

// DELETE：清空所有中獎紀錄 (重置抽獎)
export async function DELETE(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  try {
    await dbConnect();
    const result = await Winner.deleteMany({});
    return NextResponse.json({ success: true, data: { deleted: result.deletedCount } });
  } catch (error) {
    return NextResponse.json({ success: false, message: '清空中獎紀錄失敗' }, { status: 500 });
  }
}

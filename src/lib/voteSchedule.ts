// 投票開放時段與狀態判斷 (前端、後端共用)
// 時間一律寫明 +08:00 (台灣時間)，不受伺服器或觀眾裝置的時區影響。

export type VoteMode = 'auto' | 'open' | 'closed';
// auto   = 依下方時段自動開關
// open   = 管理員強制開啟 (不論時段)
// closed = 管理員強制關閉 (不論時段)

export const VOTE_WINDOWS = [
  { label: '12/12（六）14:30 – 17:00', start: '2026-12-12T14:30:00+08:00', end: '2026-12-12T17:00:00+08:00' },
  { label: '12/13（日）09:00 – 12:30', start: '2026-12-13T09:00:00+08:00', end: '2026-12-13T12:30:00+08:00' },
];

export interface VoteStatus {
  mode: VoteMode;
  isOpen: boolean;
  /** 給觀眾看的狀態說明 */
  message: string;
  /** 依時段開放中時，本時段的結束時間 (ms)；否則為 null */
  windowEnd: number | null;
  /** 依時段關閉中時，下一個時段的開始時間 (ms)；沒有下一個時段則為 null */
  nextStart: number | null;
}

export const isVoteMode = (v: unknown): v is VoteMode => v === 'auto' || v === 'open' || v === 'closed';

export function getVoteStatus(mode: VoteMode, now: number = Date.now()): VoteStatus {
  if (mode === 'open') {
    return { mode, isOpen: true, message: '投票開放中', windowEnd: null, nextStart: null };
  }
  if (mode === 'closed') {
    return { mode, isOpen: false, message: '投票目前暫停開放', windowEnd: null, nextStart: null };
  }

  const windows = VOTE_WINDOWS.map((w) => ({ start: Date.parse(w.start), end: Date.parse(w.end) }));

  const current = windows.find((w) => now >= w.start && now < w.end);
  if (current) {
    return { mode, isOpen: true, message: '投票開放中', windowEnd: current.end, nextStart: null };
  }

  const next = windows.find((w) => now < w.start);
  if (next) {
    // 已經有時段結束過 (兩個時段之間) 與完全還沒開始，顯示不同說明
    const hadWindow = windows.some((w) => now >= w.end);
    const message = hadWindow ? '本時段投票已結束' : '投票尚未開放';
    return { mode, isOpen: false, message, windowEnd: null, nextStart: next.start };
  }

  return { mode, isOpen: false, message: '投票已結束，感謝您的參與！', windowEnd: null, nextStart: null };
}

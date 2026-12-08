'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { VOTE_WINDOWS, type VoteMode, type VoteStatus } from '@/lib/voteSchedule';

const PASSWORD_KEY = 'admin_password';

const MODE_OPTIONS: { mode: VoteMode; label: string; desc: string }[] = [
  { mode: 'auto', label: '依時段自動', desc: '在下方開放時段內自動開啟，時段外自動關閉' },
  { mode: 'open', label: '立即開啟', desc: '不論時段，馬上開放投票' },
  { mode: 'closed', label: '立即關閉', desc: '不論時段，馬上停止投票' },
];

export default function VoteControlModal({ onClose }: { onClose: () => void }) {
  const [status, setStatus] = useState<VoteStatus | null>(null);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    try { setPassword(localStorage.getItem(PASSWORD_KEY) || ''); } catch {}

    fetch('/api/vote-status', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => { if (json.success) setStatus(json.data); })
      .catch(() => setNotice({ type: 'error', text: '讀取投票狀態失敗' }));
  }, []);

  const handleChangeMode = async (mode: VoteMode) => {
    if (!password) {
      setNotice({ type: 'error', text: '請先輸入管理員密碼' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/vote-status', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': password },
        body: JSON.stringify({ mode }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || '更新失敗');

      setStatus(json.data);
      try { localStorage.setItem(PASSWORD_KEY, password); } catch {}
      setNotice({ type: 'ok', text: `已切換為「${MODE_OPTIONS.find((o) => o.mode === mode)?.label}」` });
    } catch (err: any) {
      if (err.message === '管理員密碼錯誤') {
        try { localStorage.removeItem(PASSWORD_KEY); } catch {}
      }
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[#151515] border border-white/20 rounded-2xl p-5 md:p-6 w-full max-w-md shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-5 border-b border-white/10 pb-4">
          <h3 className="text-xl font-bold text-brand">投票開放設定</h3>
          <button onClick={onClose} className="text-white/60 hover:text-white text-xl cursor-pointer">✕</button>
        </div>

        {/* 目前狀態 */}
        <div className="bg-black rounded-xl border border-white/10 p-4 mb-5">
          <p className="text-xs text-white/50 mb-2">目前狀態</p>
          {status ? (
            <div className="flex items-center gap-3">
              <span className={`w-3 h-3 rounded-full ${status.isOpen ? 'bg-brand shadow-[0_0_8px_#b9ea4e]' : 'bg-red-500'}`}></span>
              <span className="text-lg font-bold">{status.isOpen ? '開放投票中' : '投票關閉中'}</span>
              <span className="text-xs text-white/50">（{MODE_OPTIONS.find((o) => o.mode === status.mode)?.label}）</span>
            </div>
          ) : (
            <p className="text-sm text-white/40">讀取中...</p>
          )}
          <div className="mt-3 pt-3 border-t border-white/10 text-xs text-white/60 space-y-1">
            <p className="text-white/40">開放時段：</p>
            {VOTE_WINDOWS.map((w) => <p key={w.start} className="font-mono">{w.label}</p>)}
          </div>
        </div>

        {/* 模式切換 */}
        <div className="flex flex-col gap-2 mb-5">
          {MODE_OPTIONS.map((o) => {
            const active = status?.mode === o.mode;
            return (
              <button
                key={o.mode}
                disabled={saving}
                onClick={() => handleChangeMode(o.mode)}
                className={`text-left p-3 rounded-lg border transition-all cursor-pointer disabled:opacity-50 ${
                  active ? 'border-brand bg-brand/10' : 'border-white/15 hover:border-white/40'
                }`}
              >
                <span className={`block text-sm font-bold ${active ? 'text-brand' : 'text-white'}`}>
                  {o.label}{active && '（目前）'}
                </span>
                <span className="block text-xs text-white/50 mt-0.5">{o.desc}</span>
              </button>
            );
          })}
        </div>

        {/* 管理員密碼 */}
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="管理員密碼"
          className="w-full bg-transparent border-b border-white/30 px-1 py-2 text-sm text-white focus:outline-none focus:border-brand"
        />

        {notice && (
          <p className={`mt-4 text-sm ${notice.type === 'ok' ? 'text-brand' : 'text-red-400'}`}>{notice.text}</p>
        )}
      </div>
    </div>,
    document.body
  );
}

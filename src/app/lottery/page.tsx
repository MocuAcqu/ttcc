'use client';

import React, { useState, useEffect, useRef } from 'react';
import Background from '@/components/Background';
import confetti from 'canvas-confetti';
import AdminMenu from '@/components/AdminMenu';

interface Prize {
  id: string;
  sponsor: string; // 贊助商
  label: string; // 按鈕上的簡稱
  title: string; // 獎品內容
  value: string; // 價值說明
  totalCount: number; // 總名額
  custom?: boolean; // 現場加碼新增的獎項 (未抽出前可刪除)
}

const EMPTY_NEW_PRIZE = { sponsor: '', label: '', title: '', value: '', totalCount: 1 };

// 中獎紀錄 (來自資料庫；電話已由伺服器隱碼)
interface WinnerRecord {
  id: string;
  prizeId: string;
  sponsor: string;
  prizeTitle: string;
  name: string;
  phone: string;
  time: string;
}

// 贊助獎品 (名額可在「獎項設定」中調整)
const DEFAULT_PRIZES: Prize[] = [
  { id: '1', sponsor: '存在音樂', label: '樂器課程', title: '東門店免費熱門樂器課程體驗乙堂', value: '市價 900 元', totalCount: 1 },
  { id: '2', sponsor: '存在音樂', label: '商城購物金', title: '官方商城購物金 1,000 元（不限金額消費可折抵 10%）', value: '每份市價 1,000 元', totalCount: 10 },
  { id: '3', sponsor: '存在音樂', label: '木吉他獎金', title: '木吉他獎金 1,500 元（購買任一款木吉他無條件折抵）', value: '每份市價 1,500 元', totalCount: 3 },
  { id: '4', sponsor: '聲島咖啡', label: '聯名套餐', title: '當月「MPS音月人聯名套餐」乙份', value: '市價 300 元起', totalCount: 1 },
  { id: '5', sponsor: '聲島咖啡', label: '咖啡折扣券', title: '現金折扣券 30 元', value: '每張 30 元', totalCount: 10 },
  { id: '6', sponsor: 'Miss GAME 密室逃脫', label: '密室逃脫券', title: '跳動格子單人免費券', value: '每張票面價值 499 元', totalCount: 9 },
  { id: '7', sponsor: '新天鵝堡', label: '桌遊', title: '桌遊', value: '總價值約 3,000 元', totalCount: 1 },
  { id: '8', sponsor: '瑪莉珍披薩', label: '披薩體驗券', title: '免費披薩體驗券', value: '', totalCount: 10 },
];

// 獎項設定 (名稱、名額) 存在這台電腦的瀏覽器中；中獎紀錄則存在資料庫 (改獎品內容時請更換版本號)
const PRIZES_STORAGE_KEY = 'lottery_prizes_v3';
// 與「投票開放設定」共用的管理員密碼保存位置
const PASSWORD_KEY = 'admin_password';

export default function LotteryPage() {
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false); // 歷史紀錄面板

  // 獎項設定狀態
  const [prizes, setPrizes] = useState<Prize[]>(() => DEFAULT_PRIZES.map((p) => ({ ...p })));
  const [prizesLoaded, setPrizesLoaded] = useState(false);

  const [selectedPrizeId, setSelectedPrizeId] = useState('1');
  const [isSpinning, setIsSpinning] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false); // 等待伺服器抽獎結果中
  const [currentWinner, setCurrentWinner] = useState<{ name: string; phone: string } | null>(null);
  const [history, setHistory] = useState<WinnerRecord[]>([]);

  // 管理員驗證 (抽獎、查看與匯出中獎名單都需要)
  const [password, setPassword] = useState('');
  const [isAuthed, setIsAuthed] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState('');

  const adminHeaders = (pw = password) => ({ 'Content-Type': 'application/json', 'x-admin-password': pw });

  // 讀取這台電腦上保存的獎項設定
  useEffect(() => {
    try {
      const saved = localStorage.getItem(PRIZES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setPrizes(parsed);
      }
    } catch {}
    setPrizesLoaded(true);
  }, []);

  useEffect(() => {
    if (!prizesLoaded) return;
    try { localStorage.setItem(PRIZES_STORAGE_KEY, JSON.stringify(prizes)); } catch {}
  }, [prizes, prizesLoaded]);

  // 以密碼向伺服器讀取中獎名單；成功即代表密碼正確
  const loadWinners = async (pw: string) => {
    const res = await fetch('/api/winners', { headers: adminHeaders(pw), cache: 'no-store' });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || '讀取中獎名單失敗');
    setHistory(json.data);
  };

  const handleLogin = async (pw: string) => {
    setAuthError('');
    try {
      await loadWinners(pw);
      setPassword(pw);
      setIsAuthed(true);
      try { localStorage.setItem(PASSWORD_KEY, pw); } catch {}
    } catch (err: any) {
      setIsAuthed(false);
      setAuthError(err.message);
      if (err.message === '管理員密碼錯誤') {
        try { localStorage.removeItem(PASSWORD_KEY); } catch {}
      }
    } finally {
      setAuthChecked(true);
    }
  };

  // 進入頁面時，若這台電腦已保存密碼就自動登入
  useEffect(() => {
    let saved = '';
    try { saved = localStorage.getItem(PASSWORD_KEY) || ''; } catch {}
    if (saved) {
      setPassword(saved);
      handleLogin(saved);
    } else {
      setAuthChecked(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 各獎項剩餘名額 = 總名額 - 資料庫中該獎項已抽出的人數
  const drawnCount = (prizeId: string) => history.filter((h) => h.prizeId === prizeId).length;
  const remainingOf = (p: Prize) => Math.max(0, p.totalCount - drawnCount(p.id));

  const currentPrize = prizes.find((p) => p.id === selectedPrizeId) || prizes[0];
  const currentRemaining = remainingOf(currentPrize);

  // 現場加碼：新增獎項
  const [newPrize, setNewPrize] = useState(EMPTY_NEW_PRIZE);
  const [newPrizeError, setNewPrizeError] = useState('');

  const handleAddPrize = () => {
    const sponsor = newPrize.sponsor.trim();
    const title = newPrize.title.trim();
    const label = newPrize.label.trim() || title;
    const totalCount = Math.floor(Number(newPrize.totalCount));
    if (!sponsor || !title) return setNewPrizeError('請填寫贊助商與獎品內容');
    if (!(totalCount >= 1)) return setNewPrizeError('名額至少 1 名');
    if (prizes.some((p) => p.label === label)) return setNewPrizeError('已有相同簡稱的獎項，請換一個簡稱');

    const id = `custom-${Date.now()}`;
    setPrizes((prev) => [...prev, { id, sponsor, label, title, value: newPrize.value.trim(), totalCount, custom: true }]);
    setNewPrize(EMPTY_NEW_PRIZE);
    setNewPrizeError('');
  };

  const handleRemovePrize = (prize: Prize) => {
    if (drawnCount(prize.id) > 0) return alert('此獎項已有人中獎，無法刪除。');
    if (!confirm(`確定要刪除「${prize.label}」嗎？`)) return;
    setPrizes((prev) => prev.filter((p) => p.id !== prize.id));
    if (selectedPrizeId === prize.id) setSelectedPrizeId(prizes[0].id);
  };

  // 3D 網格球體 Canvas 動畫邏輯
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let angle = 0;

    const radius = 120;
    const dotsCount = 120;
    const dots: { lat: number; lon: number }[] = [];

    for (let i = 0; i < dotsCount; i++) {
      const lat = Math.acos(1 - (2 * (i + 0.5)) / dotsCount) - Math.PI / 2;
      const lon = Math.sqrt(dotsCount * Math.PI) * lat;
      dots.push({ lat, lon });
    }

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      const speed = isSpinning ? 0.08 : 0.01;
      angle += speed;

      ctx.fillStyle = '#b9ea4e';
      ctx.strokeStyle = 'rgba(185, 234, 78, 0.15)';
      ctx.lineWidth = 1;

      const projectedPoints: { x: number; y: number; z: number }[] = [];

      dots.forEach((dot) => {
        const currentLon = dot.lon + angle;
        const x = radius * Math.cos(dot.lat) * Math.cos(currentLon);
        const y = radius * Math.sin(dot.lat);
        const z = radius * Math.cos(dot.lat) * Math.sin(currentLon) + radius;

        const scale = 300 / (300 + z);
        const px = centerX + x * scale;
        const py = centerY + y * scale;

        projectedPoints.push({ x: px, y: py, z });

        ctx.beginPath();
        ctx.arc(px, py, 2 * scale, 0, Math.PI * 2);
        ctx.fill();
      });

      for (let i = 0; i < projectedPoints.length; i++) {
        for (let j = i + 1; j < projectedPoints.length; j++) {
          const dx = projectedPoints[i].x - projectedPoints[j].x;
          const dy = projectedPoints[i].y - projectedPoints[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 35) {
            ctx.beginPath();
            ctx.moveTo(projectedPoints[i].x, projectedPoints[i].y);
            ctx.lineTo(projectedPoints[j].x, projectedPoints[j].y);
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isSpinning]);

  const fireFireworks = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#b9ea4e', '#ffffff', '#a6d840']
    });
  };

  const handleToggleLottery = async () => {
    if (isDrawing) return;

    if (!isSpinning) {
      if (currentRemaining <= 0) return;
      setCurrentWinner(null);
      setIsSpinning(true);
      return;
    }

    // 停止：由伺服器以密碼學安全亂數抽出一人 (排除已中獎者) 並寫入資料庫
    setIsDrawing(true);
    try {
      const res = await fetch('/api/winners', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({
          prizeId: currentPrize.id,
          sponsor: currentPrize.sponsor,
          prizeTitle: currentPrize.title,
          totalCount: currentPrize.totalCount,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || '抽獎失敗');

      const winner: WinnerRecord = json.data;
      setCurrentWinner({ name: winner.name, phone: winner.phone });
      setHistory((prev) => [winner, ...prev]);
      fireFireworks();
    } catch (err: any) {
      alert(err.message);
      // 名額狀態可能與其他電腦不同步，重新讀取一次
      loadWinners(password).catch(() => {});
    } finally {
      setIsSpinning(false);
      setIsDrawing(false);
    }
  };

  // 匯出完整中獎名單 (含完整電話，供聯絡領獎) 為 CSV，可直接用 Excel 開啟
  const handleExport = async () => {
    try {
      const res = await fetch('/api/winners?format=csv', { headers: adminHeaders(), cache: 'no-store' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.message || '匯出失敗');
      }
      const blob = await res.blob();
      const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Taipei' }).slice(0, 16).replace(/[-: ]/g, '');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `中獎名單_${stamp}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // 重置抽獎：清空資料庫中的中獎紀錄，並恢復預設獎項設定
  const handleReset = async () => {
    if (!confirm('確定要重置抽獎嗎？\n將從資料庫刪除所有中獎紀錄，並把獎項設定恢復為預設值。')) return;
    if (!confirm('此動作無法復原。建議先按「匯出名單」備份。\n確定要刪除嗎？')) return;
    try {
      const res = await fetch('/api/winners', { method: 'DELETE', headers: adminHeaders() });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || '重置失敗');
      setHistory([]);
      setPrizes(DEFAULT_PRIZES.map((p) => ({ ...p })));
      setCurrentWinner(null);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="h-dvh md:h-screen w-screen overflow-hidden bg-black text-white relative select-none flex flex-col justify-between p-4 md:p-8">
      
      <Background direction="diagonal" />

      {/* ==================== 頂部導覽列 ==================== */}
      <header className="flex items-center justify-between z-30 border-b border-white/10 pb-4 relative">
        
        <AdminMenu />

        {/* 右上角按鈕 (歷史紀錄與獎項設定) */}
        <div className="flex items-center gap-2 md:gap-3 ml-auto md:ml-[85%] mt-4">
          <button 
            onClick={() => setShowHistory(true)}
            className="text-sm md:text-base border border-white/20 px-2 md:px-3 py-1.5 rounded whitespace-nowrap hover:border-brand hover:text-brand transition-colors"
          >
            中獎紀錄 ({history.length})
          </button>
          <button 
            onClick={() => setShowSettings(true)}
            className="text-sm md:text-base border border-white/20 px-2 md:px-3 py-1.5 rounded whitespace-nowrap hover:border-brand hover:text-brand transition-colors"
          >
            獎項設定
          </button>
        </div>

      </header>

      {/* ==================== 中間：3D 幾何球體與中獎顯示區 ==================== */}
      <div className="flex-1 flex flex-col items-center justify-center relative my-2 md:-mt-8">
        
        {/* 修正 Bug：無論有無中獎者，Canvas 容器始終在 DOM 中渲染，僅透過透明度與隱藏切換，避免 WebGL Context 遺失 */}
        <div className="relative flex items-center justify-center">
          <canvas 
            ref={canvasRef} 
            width={300} 
            height={300} 
            className={`w-[240px] h-[240px] md:w-[300px] md:h-[300px] drop-shadow-[0_0_20px_rgba(185,234,78,0.2)] transition-opacity duration-300 ${
              currentWinner ? 'absolute opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          />

          {/* 中獎者揭曉畫面 */}
          {currentWinner && (
            <div className="flex flex-col items-center animate-fadeIn z-10">
              <p className="text-brand text-sm tracking-[0.3em] uppercase mb-2">🎉 恭喜中獎 🎉</p>
              <div className="border-2 border-brand p-6 md:p-8 rounded-2xl bg-[#111]/90 shadow-[0_0_30px_rgba(185,234,78,0.4)] text-center min-w-[260px] md:min-w-[320px]">
                <h2 className="text-3xl md:text-4xl font-bold text-white mb-2">{currentWinner.name}</h2>
                <p className="text-lg md:text-xl font-mono text-brand tracking-widest">{currentWinner.phone}</p>
              </div>
            </div>
          )}
        </div>

        {/* 當前獎品顯示 */}
        <div className="text-center mt-6 px-2">
          <p className="text-brand text-sm md:text-lg font-bold tracking-[0.3em] mb-2">{currentPrize.sponsor} 贊助</p>
          <h2 className="text-xl md:text-3xl font-bold tracking-wider max-w-3xl mx-auto leading-snug">
            {currentPrize.title}
          </h2>
          <p className="text-xs md:text-sm text-white/50 mt-2 font-mono">
            {currentPrize.value && <span className="mr-3">{currentPrize.value}</span>}
            (剩餘 {currentRemaining} / {currentPrize.totalCount} 名)
          </p>
        </div>

      </div>

      {/* ==================== 下方：獎項切換與控制面板 ==================== */}
      <div className="flex flex-col items-center gap-5 md:gap-10 z-20 pb-2 md:pb-10" >
        
        {/* 獎項選擇分頁按鈕 */}
        <div className="flex flex-wrap justify-center gap-2 md:gap-3">
          {prizes.map((prize) => (
            <button
              key={prize.id}
 disabled={isSpinning || isDrawing}
              onClick={() => { 
                setSelectedPrizeId(prize.id); 
                setCurrentWinner(null); // 切換獎項時清空上一筆得主
                setIsSpinning(false);
              }}
              className={`px-3 md:px-5 py-2 text-sm font-medium rounded border transition-all ${
                selectedPrizeId === prize.id
                  ? 'border-brand bg-brand text-black font-bold shadow-[0_0_10px_rgba(185,234,78,0.4)]'
                  : 'border-white/20 bg-black text-white hover:border-white/50'
              }`}
            >
              {prize.label} ({remainingOf(prize)})
            </button>
          ))}
        </div>

        {/* 開始/停止抽獎大按鈕 */}
        <button
          onClick={handleToggleLottery}
          disabled={(currentRemaining <= 0 && !isSpinning) || isDrawing}
          className={`w-full max-w-md py-3.5 md:py-4 text-lg font-bold tracking-widest rounded transition-all shadow-lg ${
            currentRemaining <= 0 && !isSpinning
              ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
              : isSpinning 
                ? 'bg-red-500 text-white hover:bg-red-600 animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.5)]' 
                : 'bg-brand text-black hover:bg-[#a6d840] shadow-[0_0_20px_rgba(185,234,78,0.4)]'
          }`}
        >
          {isDrawing ? '揭曉中...' : currentRemaining <= 0 && !isSpinning ? '此獎項已抽完' : isSpinning ? '停止抽獎 (揭曉)' : '開始抽獎'}
        </button>

      </div>

      {/* ==================== 獎項設定彈跳視窗 ==================== */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#151515] border border-white/20 rounded-2xl p-4 md:p-6 w-full max-w-lg shadow-2xl">
            <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
              <h3 className="text-xl font-bold text-brand">獎項與數量設定</h3>
              <button onClick={() => setShowSettings(false)} className="text-white/60 hover:text-white text-xl">✕</button>
            </div>

            <div className="flex flex-col gap-4 max-h-[60vh] overflow-y-auto pr-2">
              {prizes.map((prize, idx) => (
                <div key={prize.id} className="flex flex-wrap items-center gap-3 bg-black p-3 rounded-lg border border-white/10">
                  <span className="text-sm font-bold text-brand w-24 shrink-0">{prize.label}</span>
                  <input 
                    type="text" 
                    value={prize.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setPrizes((prev) => prev.map((p, i) => (i === idx ? { ...p, title } : p)));
                    }}
                    placeholder="獎品名稱"
                    className="flex-1 min-w-[140px] bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white focus:outline-none focus:border-brand"
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-white/50">總名額:</span>
                    <input 
                      type="number" 
                      value={prize.totalCount}
                      onChange={(e) => {
                        // 名額不可少於已抽出的人數
                        const totalCount = Math.max(drawnCount(prize.id), Number(e.target.value) || 0);
                        setPrizes((prev) => prev.map((p, i) => (i === idx ? { ...p, totalCount } : p)));
                      }}
                      className="w-16 bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white text-center focus:outline-none focus:border-brand"
                    />
                  </div>
                  {prize.custom && drawnCount(prize.id) === 0 && (
                    <button
                      onClick={() => handleRemovePrize(prize)}
                      title="刪除此加碼獎項"
                      className="text-white/40 hover:text-red-400 text-sm px-1"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}

              {/* 現場加碼：新增獎項 */}
              <div className="bg-black/60 p-3 rounded-lg border border-dashed border-brand/50 flex flex-col gap-3">
                <p className="text-sm font-bold text-brand">＋ 新增加碼獎項</p>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newPrize.sponsor}
                    onChange={(e) => setNewPrize({ ...newPrize, sponsor: e.target.value })}
                    placeholder="贊助商 *"
                    className="bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white focus:outline-none focus:border-brand"
                  />
                  <input
                    type="text"
                    value={newPrize.label}
                    onChange={(e) => setNewPrize({ ...newPrize, label: e.target.value })}
                    placeholder="按鈕簡稱 (如：加碼紅包)"
                    className="bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white focus:outline-none focus:border-brand"
                  />
                  <input
                    type="text"
                    value={newPrize.title}
                    onChange={(e) => setNewPrize({ ...newPrize, title: e.target.value })}
                    placeholder="獎品內容 *"
                    className="col-span-2 bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white focus:outline-none focus:border-brand"
                  />
                  <input
                    type="text"
                    value={newPrize.value}
                    onChange={(e) => setNewPrize({ ...newPrize, value: e.target.value })}
                    placeholder="價值說明 (選填)"
                    className="bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white focus:outline-none focus:border-brand"
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-white/50 shrink-0">名額:</span>
                    <input
                      type="number"
                      min={1}
                      value={newPrize.totalCount}
                      onChange={(e) => setNewPrize({ ...newPrize, totalCount: Number(e.target.value) })}
                      className="w-full bg-transparent border-b border-white/30 px-2 py-1 text-sm text-white text-center focus:outline-none focus:border-brand"
                    />
                  </div>
                </div>
                {newPrizeError && <p className="text-xs text-red-400">{newPrizeError}</p>}
                <button
                  onClick={handleAddPrize}
                  className="self-end border border-brand text-brand font-bold px-4 py-1.5 rounded text-sm hover:bg-brand hover:text-black transition-colors"
                >
                  新增獎項
                </button>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button 
                onClick={() => setShowSettings(false)}
                className="bg-brand text-black font-bold px-6 py-2.5 rounded hover:bg-[#a6d840] transition-colors"
              >
                儲存設定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 中獎歷史紀錄彈跳視窗 ==================== */}
      {showHistory && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#151515] border border-white/20 rounded-2xl p-4 md:p-6 w-full max-w-xl shadow-2xl">
            <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
              <h3 className="text-xl font-bold text-brand">中獎紀錄 ({history.length})</h3>
              <button onClick={() => setShowHistory(false)} className="text-white/60 hover:text-white text-xl">✕</button>
            </div>

            <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto pr-2">
              {history.length === 0 ? (
                <p className="text-center text-white/40 py-8">目前尚無中獎紀錄</p>
              ) : (
                history.map((item) => (
                  <div key={item.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 sm:gap-0 bg-black p-3.5 rounded-lg border border-white/10">
                    <div>
                      <span className="text-xs text-brand font-mono mr-2">[{item.time}]</span>
                      <span className="text-sm font-bold text-white">{item.sponsor} - {item.prizeTitle}</span>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-sm font-bold text-brand mr-3">{item.name}</span>
                      <span className="text-xs font-mono text-white/60">{item.phone}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <p className="mt-4 text-xs text-white/40">中獎紀錄已儲存在資料庫。匯出的檔案含完整電話，可用 Excel 開啟，請妥善保管。</p>

            <div className="mt-4 flex flex-wrap justify-between items-center gap-3">
              <button 
                onClick={handleReset}
                className="text-xs text-red-400 hover:text-red-300 border border-red-500/30 px-3 py-1.5 rounded"
              >
                重置抽獎
              </button>
              <button
                onClick={handleExport}
                disabled={history.length === 0}
                className="ml-auto text-sm border border-brand text-brand px-4 py-2.5 rounded hover:bg-brand hover:text-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                匯出名單 (Excel / CSV)
              </button>
              <button 
                onClick={() => setShowHistory(false)}
                className="bg-brand text-black font-bold px-6 py-2.5 rounded hover:bg-[#a6d840] transition-colors"
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 管理員密碼 (抽獎與中獎名單需要) ==================== */}
      {authChecked && !isAuthed && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); handleLogin(password); }}
            className="bg-[#151515] border border-white/20 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center"
          >
            <h3 className="text-xl font-bold text-brand mb-2">抽獎管理</h3>
            <p className="text-sm text-white/60 mb-6">請輸入管理員密碼，才能進行抽獎與查看中獎名單。</p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="管理員密碼"
              autoFocus
              className="w-full bg-transparent border-b border-white/30 px-1 py-2 text-center text-white focus:outline-none focus:border-brand"
            />
            {authError && <p className="mt-3 text-sm text-red-400">{authError}</p>}
            <button type="submit" className="mt-6 w-full bg-brand text-black font-bold py-3 rounded hover:bg-[#a6d840] transition-colors">
              進入抽獎
            </button>
          </form>
        </div>
      )}

    </div>
  );
}
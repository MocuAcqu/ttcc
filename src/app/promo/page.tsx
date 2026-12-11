'use client';

import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import Background from '@/components/Background';
import { useRouter } from 'next/navigation';
import AdminMenu from '@/components/AdminMenu';
import { useTransition } from '@/context/TransitionContext';
import { projectsData } from '@/data/projects'; 
import Image from 'next/image';
import { isMobileViewport } from '@/lib/viewport';

const PROMO_INDEX_KEY = 'promo_next_index';

export default function PromoPage() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentUrl, setCurrentUrl] = useState('');
  const { navigate } = useTransition();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentUrl(window.location.origin);
    }

    // 手機瀏覽時不自動換組、不自動跳頁，讓觀眾可以慢慢閱讀
    if (isMobileViewport()) return;

    // 從上次輪播停下的組別接著播，避免每輪都只播到前幾組
    try {
      const saved = Number(localStorage.getItem(PROMO_INDEX_KEY));
      if (Number.isInteger(saved) && saved >= 0) setCurrentIndex(saved % projectsData.length);
    } catch {}

    const autoSlide = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % projectsData.length);
    }, 5000);

    // 提早 0.5 秒停止換組再跳頁，避免第 30 秒時下一組閃一下就被記成「已播過」而被跳過
    const redirectTimer = setTimeout(() => {
      const autoRotateSetting = localStorage.getItem('auto_rotate');
      if (autoRotateSetting !== 'false') {
        clearInterval(autoSlide);
        navigate('/');
      }
    }, 29500);

    return () => {
      clearInterval(autoSlide);
      clearTimeout(redirectTimer);
    };
  }, [navigate]);

  // 記下「下一組」：離開本頁後，下一輪從下一組開始，不重播目前這組
  useEffect(() => {
    if (isMobileViewport()) return;
    try { localStorage.setItem(PROMO_INDEX_KEY, String((currentIndex + 1) % projectsData.length)); } catch {}
  }, [currentIndex]);

  const currentProject = projectsData[currentIndex];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? projectsData.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % projectsData.length);
  };

  return (
    <div className="min-h-dvh md:h-screen w-screen overflow-x-hidden md:overflow-hidden bg-black text-white relative select-none flex flex-col justify-between p-4 md:p-8">
      
      <Background direction="diagonal" />

      <header className="flex items-center justify-between z-30 border-b border-white/10 relative pb-3 md:pb-0" >
        <AdminMenu />

        <div className="flex items-center gap-3 ml-12 md:ml-24 mt-2">
          <span className="w-3 h-3 rounded-full bg-brand animate-ping"></span>
          <h1 className="text-lg md:text-3xl font-light tracking-[0.15em] md:tracking-[0.2em]">
            <span className="text-brand font-bold mr-2">PROJECT</span> PROMOTION
          </h1>
        </div>

      </header>

      {/* ==================== 中間：主卡片輪播區 ==================== */}
      <div className="flex-1 flex items-center justify-between md:px-12 relative my-4">
        <button onClick={handlePrev} className="hidden md:block z-20 text-white/50 hover:text-brand transition-colors text-6xl font-light p-4 focus:outline-none">&#10094;</button>

        <div className="w-full md:w-[85%] max-w-[1500px] md:h-[65vh] bg-[#111]/90 border border-white/20 rounded-2xl p-4 md:p-8 flex flex-col md:flex-row gap-5 md:gap-8 shadow-2xl backdrop-blur-md relative z-10 overflow-hidden">
          
          {/* 左側圖片區 */}
          {/* 依組照原始比例 4696 x 3131 (約 3:2) 顯示：寬度佔卡片 62%，高度依比例自動計算 */}
          <div className="w-full aspect-[4696/3131] md:w-[62%] md:h-auto md:max-h-full bg-gradient-to-br from-white/10 to-black rounded-xl border border-white/10 flex items-center justify-center overflow-hidden relative shrink-0 self-center">
             {currentProject.image ? (
               <Image
                 src={currentProject.image}
                 alt={currentProject.title}
                 fill
                 sizes="(min-width: 768px) 62vw, 100vw"
                 className="object-contain"
               />
             ) : (
               <span className="text-white/30 tracking-widest text-sm">PROJECT IMAGE</span>
             )}
          </div>

          <div className="w-full md:flex-1 md:min-w-0 flex flex-col justify-start md:h-full md:overflow-y-auto md:pr-4 custom-scrollbar">
            <h2 className="text-xl md:text-3xl font-bold text-brand mb-3 md:mb-6">{currentProject.title}</h2>
            <p className="font-semibold text-white/60 mb-3 md:mb-6 tracking-widest">{currentProject.num}</p>

            <div className="border-b border-white/10 pb-4 mb-6 text-xs text-white/50 tracking-widest shrink-0">
              <p className="mb-1">團隊成員：{currentProject.members}</p>
              <p>指導教授：{currentProject.professor}</p>
            </div>
            <div className="space-y-6">
              <div>
                <h3 className="text-brand font-bold mb-1 tracking-widest text-sm">【專題介紹】</h3>
                <p className="text-white/80 text-sm md:text-base leading-relaxed text-justify">{currentProject.desc}</p>
              </div>

              <div>
                <h3 className="text-brand font-bold mb-1 tracking-widest text-sm">【製作心路歷程】</h3>
                <p className="text-white/70 text-sm md:text-[15px] leading-relaxed text-justify">{currentProject.journey}</p>
              </div>

              <div>
                <h3 className="text-[#D4AF37] font-bold mb-1 tracking-widest text-sm">【給指導老師的話】</h3>
                <p className="text-white/60 text-sm leading-relaxed text-justify bg-white/5 p-3 rounded border-l-2 border-[#D4AF37]">{currentProject.messageToProf}</p>
              </div>
            </div>

            
          </div>

        </div>

        <button onClick={handleNext} className="hidden md:block z-20 text-white/50 hover:text-brand transition-colors text-6xl font-light p-4 focus:outline-none">&#10095;</button>
      </div>

      {/* ==================== 下方：分頁圓點與 QR Code 宣傳區 ==================== */}
      <div className="flex flex-col items-center gap-4 z-20">
        
        {/* 分頁圓點指示器 (模擬截圖中的一排小圓點，當前組別變綠燈) */}
        <div className="flex items-center gap-2">
          {/* 手機：左右切換按鈕放在圓點兩側 */}
          <button onClick={handlePrev} className="md:hidden text-white/60 active:text-brand text-2xl px-3" aria-label="上一組">&#10094;</button>
          {projectsData.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`rounded-full transition-all duration-300 ${
                currentIndex === idx 
                  ? 'w-6 h-2 bg-brand shadow-[0_0_8px_#b9ea4e]' 
                  : 'w-2 h-2 bg-white/30 hover:bg-white/60'
              }`}
            />
          ))}
          <button onClick={handleNext} className="md:hidden text-white/60 active:text-brand text-2xl px-3" aria-label="下一組">&#10095;</button>
        </div>

        {/* 左下角 QR Code 與投票引導文字 */}
        <div className="w-full flex flex-col md:flex-row items-center justify-between gap-4 md:gap-0 md:px-6 pt-4 md:pt-2 border-t border-white/10">
          <div className="hidden md:flex items-center gap-4">
            <div className="bg-white p-2 rounded-lg shadow-lg">
               {currentUrl ? (
                  <QRCodeSVG value={`${currentUrl}/vote`} size={75} level="M" />
                ) : (
                  <div className="text-black text-xs">載入中...</div>
                )}
            </div>
            <div>
              <span className="text-xs text-brand tracking-widest block font-bold">投票連結</span>
              <span className="text-[12px] text-white/50">一人一票 投票抽獎</span>
            </div>
          </div>

          <div className="text-center md:text-right">
            <p className="text-lg font-bold text-white tracking-wide">投下你神聖的一票吧 ~</p>
            <p className="text-md text-white/60">來看看誰是你心目中的 <span className="text-brand font-bold">「最佳人氣王」</span></p>
          </div>

          {/* 手機：直接提供投票按鈕 */}
          <button onClick={() => navigate('/vote')} className="md:hidden w-full bg-brand text-black font-bold py-3 rounded-lg tracking-widest">
            前往投票
          </button>
        </div>

      </div>

    </div>
  );
}
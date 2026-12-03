// 判斷目前是否為手機寬度 (小於 Tailwind 的 md 斷點 768px)。
// 大螢幕頁面的自動輪播 / 自動跳頁只適合展場大螢幕，手機瀏覽時會用它來停用。
// 只能在瀏覽器端 (例如 useEffect 內) 呼叫。
export const isMobileViewport = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

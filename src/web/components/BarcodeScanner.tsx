import { useEffect, useRef, useState } from 'react';
import { detectBarcodes, grayFromRGBA } from '../lib/detect';
import { scanRegion } from '../lib/frame';
import { PairTracker, pairFromDetections, type Detection, type ScannedPair } from '../lib/scanPair';

const INTERVAL_MS = 200;
/** 讀碼區域最寬幾像素（直的 4K 畫面寬 2160，不縮）。 */
const MAX_WIDTH = 2160;
/** 兩條條碼的 y 至少要差這個比例的讀碼區域高度。 */
const MIN_GAP_RATIO = 0.03;

/** 診斷用：這一格讀到什麼、為什麼沒配成一張卡。 */
function describeFrame(video: string, w: number, h: number, dets: Detection[], pair: ScannedPair | null, result: string): string {
  const found = dets.map((d) => `${d.format.replace('ZBAR_', '')} …${d.text.slice(-4)}(${d.text.length}碼) y=${Math.round(d.y)}`).join('、');
  const status = pair ? (result === 'new' ? '配對成功' : result === 'same' ? '已處理過' : '確認中') : '未配對';
  return `相機 ${video} → 讀 ${w}×${h}｜讀到 ${dets.length} 條${found ? `：${found}` : ''}｜${status}`;
}

interface Props {
  /** 只有出現新的一組（不同於上一組）才會呼叫。 */
  onPair: (p: ScannedPair) => void;
  hint: string;
  tracker?: PairTracker;
}

export function BarcodeScanner({ onPair, hint, tracker }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onPairRef = useRef(onPair);
  onPairRef.current = onPair;
  const trackerRef = useRef(tracker ?? new PairTracker());
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [diag, setDiag] = useState('開啟相機中…');

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const canvas = document.createElement('canvas');

    // 上一格讀完才排下一格，不會同時跑兩次
    const tick = async () => {
      const video = videoRef.current;
      if (stopped || !video) return;
      try {
        if (video.videoWidth) {
          // 只讀畫面中間 16:9 的橫向區域（跟畫面上顯示的取景範圍一致）
          const { sx, sy, sw, sh } = scanRegion(video.videoWidth, video.videoHeight);
          const scale = Math.min(1, MAX_WIDTH / sw);
          const w = Math.round(sw * scale);
          const h = Math.round(sh * scale);
          if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
          ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
          const dets = await detectBarcodes(grayFromRGBA(ctx.getImageData(0, 0, w, h).data, w, h), w, h);
          if (stopped) return;
          const pair = pairFromDetections(dets, h * MIN_GAP_RATIO);
          const result = trackerRef.current.offer(pair);
          setDiag(describeFrame(`${video.videoWidth}×${video.videoHeight}`, w, h, dets, pair, result));
          if (result === 'new' && pair) onPairRef.current(pair);
        }
      } catch (e) {
        // 任何錯誤都顯示出來，而且不能讓掃描迴圈停掉
        setDiag(`錯誤：${e instanceof Error ? `${e.name} ${e.message}` : String(e)}`);
      } finally {
        if (!stopped) timer = setTimeout(() => void tick(), INTERVAL_MS);
      }
    };

    // 要 4K 讓條碼更清楚；不支援時瀏覽器會給最接近的解析度
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false })
      .then(async (s) => {
        stream = s;
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = s;
        await video.play();
        setDiag('相機已開啟，等待畫面…');
        void tick();
      })
      .catch((e: unknown) => {
        const name = (e as { name?: string })?.name;
        setCameraError(name === 'NotAllowedError'
          ? '相機權限被拒絕。請到瀏覽器設定允許此網站使用相機，或改用手動輸入。'
          : `無法開啟相機：${e instanceof Error ? e.message : String(e)}`);
      });

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (cameraError) return <p className="error">{cameraError}</p>;
  return (
    <div className="scanner">
      <div className="scanner-view">
        <video ref={videoRef} className="scanner-video" muted playsInline />
        <div className="scanner-frame" aria-hidden />
        <p className="scanner-hint">{hint}</p>
      </div>
      <p className="scanner-diag">{diag}</p>
    </div>
  );
}

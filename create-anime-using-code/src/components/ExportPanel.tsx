import { useEffect, useRef, useState } from 'react';
import type { FilmPlayer, Snap } from '../anime/player';
import { CloseIcon, DownloadIcon } from './art';

type State =
  | { k: 'idle' }
  | { k: 'run'; p: number; left: number | null }
  | { k: 'done'; url: string; mb: number }
  | { k: 'err'; msg: string };

const left = (s: number) => (s < 60 ? `${Math.max(1, Math.round(s))} sn` : `${Math.floor(s / 60)} dk ${Math.round(s % 60)} sn`);

/** Filmi MP4 olarak kaydetme paneli */
export function ExportPanel({ player, snap, onClose }: { player: FilmPlayer; snap: Snap; onClose: () => void }) {
  const [h, setH] = useState<720 | 1080>(1080);
  const [subs, setSubs] = useState(true);
  const [st, setSt] = useState<State>({ k: 'idle' });
  const abort = useRef<AbortController | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const supported = typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined';

  useEffect(() => {
    const d = box.current;
    if (d && !d.open) d.showModal();
    return () => abort.current?.abort();
  }, []);
  const url = st.k === 'done' ? st.url : null;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const start = async () => {
    player.pause();
    const ac = new AbortController();
    abort.current = ac;
    setSt({ k: 'run', p: 0, left: null });
    try {
      const { exportFilm } = await import('../anime/exporter');
      const blob = await exportFilm({
        height: h,
        subs,
        wav: player.wav,
        signal: ac.signal,
        onProgress: (p, l) => !ac.signal.aborted && setSt({ k: 'run', p, left: l }),
      });
      const u = URL.createObjectURL(blob);
      setSt({ k: 'done', url: u, mb: blob.size / 1e6 });
      const a = document.createElement('a');
      a.href = u;
      a.download = `son-yildiz-${h}p.mp4`;
      a.click();
    } catch (e) {
      if (ac.signal.aborted) setSt({ k: 'idle' });
      else setSt({ k: 'err', msg: e instanceof Error ? e.message : 'Video kodlanamadı.' });
    }
  };

  const pick = 'rounded-full px-4 py-2 text-base transition-colors';
  return (
    <dialog
      ref={box}
      onClose={onClose}
      onCancel={(e) => st.k === 'run' && e.preventDefault()}
      aria-labelledby="indir-baslik"
      className="m-auto w-[min(92vw,29rem)] rounded-3xl bg-night p-7 text-white shadow-[0_30px_90px_rgba(5,4,15,.8)] backdrop:bg-ink/70"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="indir-baslik" className="text-2xl font-extrabold">
          Filmi MP4 olarak indir
        </h2>
        {st.k !== 'run' && (
          <button type="button" onClick={() => box.current?.close()} aria-label="Kapat" className="-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-mist hover:bg-white/10 hover:text-white">
            <CloseIcon />
          </button>
        )}
      </div>

      {!supported ? (
        <p className="mt-3 text-mist">Bu tarayıcı video kodlamayı desteklemiyor. Güncel Chrome, Edge veya Firefox ile açınca filmi dosya olarak kaydedebilirsin.</p>
      ) : st.k === 'run' ? (
        <div className="mt-5">
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full bg-star transition-[width] duration-200" style={{ width: `${st.p * 100}%` }} />
          </div>
          <p className="mt-3 flex justify-between text-mist" role="status">
            <span>Kareler çiziliyor, %{Math.floor(st.p * 100)}</span>
            <span>{st.left !== null && `kalan ${left(st.left)}`}</span>
          </p>
          <p className="mt-2 text-sm text-mist">Bu sekme açık kalsın.</p>
          <button type="button" onClick={() => abort.current?.abort()} className="mt-5 rounded-full bg-white/10 px-5 py-2.5 font-extrabold hover:bg-white/20">
            İptal et
          </button>
        </div>
      ) : st.k === 'done' ? (
        <div className="mt-3">
          <p className="text-mist">Film hazır, {st.mb.toFixed(0)} MB. İndirme başlamadıysa düğmeye bas.</p>
          <a href={st.url} download={`son-yildiz-${h}p.mp4`} className="mt-5 inline-flex items-center gap-2 rounded-full bg-star px-6 py-3 font-extrabold text-ink hover:bg-white">
            <DownloadIcon size={20} /> Dosyayı kaydet
          </a>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-mist">Film kare kare yeniden çizilip bilgisayarında videoya dönüştürülür. Hiçbir şey internete yüklenmez.</p>
          <div className="mt-5 flex items-center gap-2" role="radiogroup" aria-label="Çözünürlük">
            {([1080, 720] as const).map((q) => (
              <button key={q} type="button" role="radio" aria-checked={h === q} onClick={() => setH(q)} className={`${pick} ${h === q ? 'bg-star font-extrabold text-ink' : 'bg-white/10 hover:bg-white/20'}`}>
                {q}p
              </button>
            ))}
            <label className="ml-auto flex cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={subs} onChange={(e) => setSubs(e.target.checked)} className="h-5 w-5 accent-[#ffe0a0]" />
              Altyazılı
            </label>
          </div>
          {st.k === 'err' && <p className="mt-4 text-[#ffb3b3]">{st.msg} Daha düşük çözünürlükle yeniden dene.</p>}
          <button
            type="button"
            onClick={start}
            disabled={!snap.ready}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-star px-6 py-3 font-extrabold text-ink hover:bg-white disabled:bg-white/20 disabled:text-mist"
          >
            <DownloadIcon size={20} />
            {snap.ready ? 'Videoyu oluştur' : `Müzik besteleniyor, %${Math.round(snap.music * 100)}`}
          </button>
        </div>
      )}
    </dialog>
  );
}

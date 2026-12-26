'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export type TableCardThemeId = 'warm' | 'ivory' | 'dark';

interface ThemePalette {
  id: TableCardThemeId;
  label: string;
  desc: string;
  bg: string;
  outerBorder: string;
  innerBorder: string;
  text: string;
  muted: string;
  accent: string;
  pillBg: string;
  pillText: string;
  qrFrameBg: string;
  qrFrameBorder: string;
}

const CARD_THEMES: Record<TableCardThemeId, ThemePalette> = {
  warm: {
    id: 'warm',
    label: 'Kertas Hangat',
    desc: 'Senada dengan dashboard & nuansa film',
    bg: '#F7F4EF',
    outerBorder: '#1C1B19',
    innerBorder: '#DFD6C7',
    text: '#1C1B19',
    muted: '#57534E',
    accent: '#B83A2D',
    pillBg: '#EFECE6',
    pillText: '#B83A2D',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#DFD9CE',
  },
  ivory: {
    id: 'ivory',
    label: 'Gading Minimalis',
    desc: 'Bersih & formal untuk akad/resepsi',
    bg: '#FFFFFF',
    outerBorder: '#AD5D4E',
    innerBorder: '#EFE5DF',
    text: '#1C1B19',
    muted: '#6B665E',
    accent: '#AD5D4E',
    pillBg: '#F9F2EE',
    pillText: '#8D3D2F',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#E6DDD2',
  },
  dark: {
    id: 'dark',
    label: 'Malam Analog',
    desc: 'Elegan untuk resepsi malam & lounge',
    bg: '#181614',
    outerBorder: '#3A352E',
    innerBorder: '#2C2823',
    text: '#F5F1EA',
    muted: '#B5AEA4',
    accent: '#D97757',
    pillBg: '#26221E',
    pillText: '#E89578',
    qrFrameBg: '#FFFFFF',
    qrFrameBorder: '#FFFFFF',
  },
};

const ID_MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatEventDateId(raw?: string | null): string | null {
  if (!raw) return null;
  const match = raw.trim().slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const monthName = ID_MONTHS_LONG[m - 1];
  if (!monthName || d < 1 || d > 31) return null;
  return `${d} ${monthName} ${y}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const result: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      if (result.length > 0 && result.length < maxLines) result.push('');
      continue;
    }

    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        if (line) {
          result.push(line);
          if (result.length >= maxLines) return truncateLastLine(result, maxWidth, ctx);
        }
        line = word;
      }
    }
    if (line) {
      result.push(line);
      if (result.length >= maxLines) return truncateLastLine(result, maxWidth, ctx);
    }
  }

  return result;
}

function truncateLastLine(
  lines: string[],
  maxWidth: number,
  ctx: CanvasRenderingContext2D
): string[] {
  if (lines.length === 0) return lines;
  const last = lines[lines.length - 1];
  if (ctx.measureText(last).width <= maxWidth) return lines;
  let trimmed = last;
  while (trimmed.length > 0 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  const copy = [...lines];
  copy[copy.length - 1] = `${trimmed.trim()}...`;
  return copy;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar QR.'));
    img.src = src;
  });
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

interface TableCardStudioProps {
  slug: string;
  eventTitle: string;
  eventDate?: string | null;
  guestLinkDisplay: string;
  tableLabel: string;
  onTableLabelChange: (val: string) => void;
  tableMessage: string;
  onTableMessageChange: (val: string) => void;
  saving: boolean;
  savedMsg: string | null;
  onSave: (e: React.FormEvent) => void;
}

export function TableCardStudio({
  slug,
  eventTitle,
  eventDate = null,
  guestLinkDisplay,
  tableLabel,
  onTableLabelChange,
  tableMessage,
  onTableMessageChange,
  saving,
  savedMsg,
  onSave,
}: TableCardStudioProps) {
  const [theme, setTheme] = useState<TableCardThemeId>('warm');
  const [showDate, setShowDate] = useState<boolean>(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [resolvedUrl, setResolvedUrl] = useState<string>(guestLinkDisplay);
  const [exporting, setExporting] = useState<'poster' | 'qr' | 'print' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const palette = CARD_THEMES[theme];
  const formattedDate = showDate ? formatEventDateId(eventDate) : null;
  const displayLabel = (tableLabel.trim() || 'MEJA TAMU').toUpperCase();
  const displayTitle = eventTitle.trim() || slug;
  const displayMessage =
    tableMessage.trim() ||
    'Scan QR untuk membuka kamera disposable digital acara ini. Tanpa perlu install aplikasi.';

  useEffect(() => {
    const absUrl = guestLinkDisplay.startsWith('http')
      ? guestLinkDisplay
      : `${window.location.origin}${guestLinkDisplay.startsWith('/') ? '' : '/'}${guestLinkDisplay}`;
    setResolvedUrl(absUrl);

    let cancelled = false;
    QRCode.toDataURL(absUrl, {
      width: 900,
      margin: 1,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#1C1B19',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setExportError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setExportError('Gagal membuat QR lokal. Muat ulang halaman.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [guestLinkDisplay]);

  const buildPosterDataUrl = async (): Promise<string> => {
    if (!qrDataUrl) throw new Error('QR Code belum siap.');

    if (typeof document !== 'undefined' && 'fonts' in document) {
      await (document as Document & { fonts: FontFaceSet }).fonts.ready.catch(() => undefined);
    }

    // Ukuran tepat A6 (105 x 148 mm) pada 300 DPI
    const W = 1240;
    const H = 1748;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia di browser.');

    const serifFamily =
      (document.querySelector('h1, h2, h3') &&
        getComputedStyle(document.querySelector('h2') || document.body).fontFamily) ||
      'Georgia, "Times New Roman", serif';
    const sansFamily = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const monoFamily = '"Courier New", ui-monospace, monospace';

    // Latar belakang
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, H);

    // Bingkai luar & dalam
    drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 48);
    ctx.lineWidth = theme === 'warm' ? 8 : 5;
    ctx.strokeStyle = palette.outerBorder;
    ctx.stroke();

    drawRoundedRect(ctx, 72, 72, W - 144, H - 144, 34);
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.innerBorder;
    ctx.stroke();

    // Pill Label Meja
    ctx.font = `700 28px ${monoFamily}`;
    const pillPadX = 44;
    const pillTextW = ctx.measureText(displayLabel).width;
    const pillW = Math.min(W - 220, pillTextW + pillPadX * 2);
    const pillH = 66;
    const pillX = (W - pillW) / 2;
    const pillY = 148;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
    ctx.fillStyle = palette.pillBg;
    ctx.fill();

    ctx.fillStyle = palette.pillText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayLabel, W / 2, pillY + pillH / 2 + 2, pillW - 36);

    // Judul Acara
    ctx.fillStyle = palette.text;
    ctx.font = `700 78px ${serifFamily}`;
    const titleLines = wrapLines(ctx, displayTitle, W - 240, 2);
    let cursorY = 290;
    const titleLineH = 92;
    for (const line of titleLines) {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += titleLineH;
    }

    // Tanggal (opsional)
    if (formattedDate) {
      ctx.fillStyle = palette.muted;
      ctx.font = `500 30px ${monoFamily}`;
      ctx.fillText(formattedDate.toUpperCase(), W / 2, cursorY + 4);
      cursorY += 46;
    }

    // Garis pemisah tipis
    ctx.strokeStyle = palette.innerBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, cursorY + 18);
    ctx.lineTo(W / 2 + 90, cursorY + 18);
    ctx.stroke();

    // Kotak QR
    const qrBoxSize = 620;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = Math.max(545, cursorY + 62);

    ctx.save();
    ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(28,27,25,0.08)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 42);
    ctx.fillStyle = palette.qrFrameBg;
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 42);
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.qrFrameBorder;
    ctx.stroke();

    const qrImg = await loadImage(qrDataUrl);
    const qrPad = 42;
    ctx.drawImage(qrImg, qrBoxX + qrPad, qrBoxY + qrPad, qrBoxSize - qrPad * 2, qrBoxSize - qrPad * 2);

    // Sub-label URL
    ctx.fillStyle = palette.muted;
    ctx.font = `600 28px ${monoFamily}`;
    ctx.fillText(`/e/${slug}`, W / 2, qrBoxY + qrBoxSize + 56);

    // Petunjuk singkat
    ctx.fillStyle = palette.accent;
    ctx.font = `600 24px ${sansFamily}`;
    ctx.fillText('ARAHKAN KAMERA HP · TANPA INSTALL APLIKASI', W / 2, qrBoxY + qrBoxSize + 106);

    // Pesan sambutan
    ctx.fillStyle = palette.muted;
    ctx.font = `400 32px ${sansFamily}`;
    const msgLines = wrapLines(ctx, displayMessage, W - 260, 4);
    let msgY = Math.max(qrBoxY + qrBoxSize + 190, 1340);
    for (const line of msgLines) {
      ctx.fillText(line, W / 2, msgY);
      msgY += 46;
    }

    // Wordmark kuma.
    const markY = H - 132;
    ctx.font = `700 58px ${sansFamily}`;
    ctx.textAlign = 'left';
    const wKuma = ctx.measureText('kuma').width;
    const wDot = ctx.measureText('.').width;
    const startX = (W - (wKuma + wDot)) / 2;
    ctx.fillStyle = palette.text;
    ctx.fillText('kuma', startX, markY);
    ctx.fillStyle = palette.accent;
    ctx.fillText('.', startX + wKuma, markY);

    return canvas.toDataURL('image/png');
  };

  const handleDownloadPoster = async () => {
    setExporting('poster');
    setExportError(null);
    try {
      const dataUrl = await buildPosterDataUrl();
      triggerDownload(dataUrl, `kartu-meja-${slug}-a6.png`);
    } catch {
      setExportError('Gagal mengekspor poster A6. Coba ulangi.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadQrOnly = async () => {
    setExporting('qr');
    setExportError(null);
    try {
      const hiResQr = await QRCode.toDataURL(resolvedUrl, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#1C1B19', light: '#FFFFFF' },
      });
      triggerDownload(hiResQr, `qr-${slug}.png`);
    } catch {
      setExportError('Gagal mengekspor file QR.');
    } finally {
      setExporting(null);
    }
  };

  const handlePrintA6 = async () => {
    setExporting('print');
    setExportError(null);
    try {
      const posterUrl = await buildPosterDataUrl();
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc || !iframe.contentWindow) {
        document.body.removeChild(iframe);
        window.print();
        return;
      }

      doc.open();
      doc.write(
        `<!doctype html><html><head><title>Kartu Meja ${slug}</title><style>@page{size:105mm 148mm;margin:0;}*{margin:0;padding:0;box-sizing:border-box;}html,body{width:105mm;height:148mm;background:#fff;overflow:hidden;}img{width:105mm;height:148mm;display:block;object-fit:contain;}</style></head><body><img id="p" src="${posterUrl}" alt="Kartu Meja QR A6" /></body></html>`
      );
      doc.close();

      const img = doc.getElementById('p') as HTMLImageElement | null;
      const runPrint = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        window.setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 60000);
      };

      if (img && !img.complete) {
        img.onload = runPrint;
      } else {
        window.setTimeout(runPrint, 120);
      }
    } catch {
      setExportError('Gagal menyiapkan mode cetak A6. Coba unduh PNG lalu cetak manual.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Form Pengaturan Kartu */}
      <form
        onSubmit={onSave}
        className="lg:col-span-6 bg-[#EFECE6] border border-[#DFD9CE] rounded-3xl p-6 sm:p-8 space-y-5"
      >
        <div className="space-y-1">
          <p className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#B83A2D] font-semibold">
            Studio Poster A6 · 300 DPI
          </p>
          <h2 className="font-serif text-3xl text-[#1C1B19]">Kartu Meja QR</h2>
          <p className="text-xs text-[#57534E] leading-relaxed">
            QR dibuat langsung secara lokal (tanpa server luar). Pilih tema, sesuaikan teks, lalu unduh PNG siap cetak atau cetak langsung ukuran A6 (105 × 148 mm).
          </p>
        </div>

        {savedMsg && (
          <p className="text-xs text-[#4D5A47] bg-[#6E7A67]/15 border border-[#6E7A67]/30 p-3 rounded-xl font-semibold">
            {savedMsg}
          </p>
        )}

        {exportError && (
          <p className="text-xs text-[#9E2F24] bg-[#B83A2D]/10 border border-[#B83A2D]/30 p-3 rounded-xl font-medium">
            {exportError}
          </p>
        )}

        {/* Pilihan Tema */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#1C1B19]">
            Tema Kartu
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(Object.values(CARD_THEMES) as ThemePalette[]).map((item) => {
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                    active
                      ? 'border-[#B83A2D] bg-[#F7F4EF] ring-2 ring-[#B83A2D]/20'
                      : 'border-[#DFD9CE] bg-[#F7F4EF]/70 hover:border-[#1C1B19]/40'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border shrink-0"
                      style={{
                        backgroundColor: item.bg,
                        borderColor: item.outerBorder,
                      }}
                    />
                    <span className="text-xs font-semibold text-[#1C1B19]">
                      {item.label}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#57534E] mt-1 leading-snug">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#1C1B19]">Label Meja</label>
          <input
            type="text"
            value={tableLabel}
            onChange={(e) => onTableLabelChange(e.target.value)}
            placeholder="MEJA TAMU"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none focus:border-[#B83A2D]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#1C1B19]">
            Pesan Sambutan Tamu
          </label>
          <textarea
            rows={3}
            value={tableMessage}
            onChange={(e) => onTableMessageChange(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F4EF] border border-[#DFD9CE] text-xs outline-none focus:border-[#B83A2D]"
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#1C1B19] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showDate}
            onChange={(e) => setShowDate(e.target.checked)}
            className="accent-[#B83A2D] w-4 h-4"
          />
          <span>Tampilkan tanggal acara pada kartu (jika tersedia)</span>
        </label>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DFD9CE]">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-full bg-[#1C1B19] hover:bg-[#33302B] text-[#F7F4EF] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Teks Kartu'}
          </button>

          <button
            type="button"
            onClick={handleDownloadPoster}
            disabled={!qrDataUrl || exporting !== null}
            className="px-5 py-2.5 rounded-full bg-[#B83A2D] hover:bg-[#9E2F24] text-[#F7F4EF] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {exporting === 'poster' ? 'Membuat PNG...' : 'Unduh Poster A6 (PNG)'}
          </button>

          <button
            type="button"
            onClick={handlePrintA6}
            disabled={!qrDataUrl || exporting !== null}
            className="px-4 py-2.5 rounded-full bg-[#F7F4EF] border border-[#1C1B19] text-[#1C1B19] hover:bg-[#1C1B19] hover:text-[#F7F4EF] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {exporting === 'print' ? 'Menyiapkan...' : 'Cetak A6'}
          </button>

          <button
            type="button"
            onClick={handleDownloadQrOnly}
            disabled={!qrDataUrl || exporting !== null}
            className="px-4 py-2.5 rounded-full bg-[#F7F4EF] border border-[#DFD9CE] text-[#57534E] hover:border-[#1C1B19] hover:text-[#1C1B19] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {exporting === 'qr' ? 'Menyiapkan...' : 'Unduh QR Saja'}
          </button>
        </div>

        <p className="text-[11px] font-mono text-[#57534E] break-all">
          Tujuan QR: {resolvedUrl}
        </p>
      </form>

      {/* Pratinjau Kartu A6 */}
      <div className="lg:col-span-6 flex flex-col items-center gap-3">
        <div
          className="w-[310px] sm:w-[340px] aspect-[105/148] rounded-2xl p-3 shadow-2xl transition-colors"
          style={{
            backgroundColor: palette.bg,
            border: `${theme === 'warm' ? '2px' : '1.5px'} solid ${palette.outerBorder}`,
          }}
        >
          <div
            className="w-full h-full rounded-xl p-5 flex flex-col justify-between text-center"
            style={{ border: `1px solid ${palette.innerBorder}` }}
          >
            <div className="space-y-1.5">
              <span
                className="inline-block font-mono text-[9px] tracking-[0.14em] uppercase px-3 py-1 rounded-full font-bold"
                style={{
                  backgroundColor: palette.pillBg,
                  color: palette.pillText,
                }}
              >
                {displayLabel}
              </span>
              <h3
                className="font-serif text-2xl pt-1 leading-tight line-clamp-2"
                style={{ color: palette.text }}
              >
                {displayTitle}
              </h3>
              {formattedDate && (
                <p
                  className="font-mono text-[9px] tracking-widest uppercase"
                  style={{ color: palette.muted }}
                >
                  {formattedDate}
                </p>
              )}
            </div>

            <div className="my-auto flex flex-col items-center gap-2 py-2">
              <div
                className="w-40 h-40 rounded-xl p-2 flex items-center justify-center shadow-sm"
                style={{
                  backgroundColor: palette.qrFrameBg,
                  border: `1px solid ${palette.qrFrameBorder}`,
                }}
              >
                {qrDataUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt="QR Code Kamera Tamu"
                      className="w-full h-full object-contain"
                    />
                  </>
                ) : (
                  <span className="text-[10px] font-mono text-[#57534E]">
                    Memuat QR...
                  </span>
                )}
              </div>
              <span
                className="font-mono text-[10px] font-semibold"
                style={{ color: palette.muted }}
              >
                /e/{slug}
              </span>
              <span
                className="text-[8px] font-semibold tracking-[0.12em] uppercase"
                style={{ color: palette.accent }}
              >
                Arahkan kamera HP · Tanpa install aplikasi
              </span>
            </div>

            <div className="space-y-2">
              <p
                className="text-[10.5px] leading-snug line-clamp-3"
                style={{ color: palette.muted }}
              >
                {displayMessage}
              </p>
              <p
                className="font-bold text-sm tracking-tight"
                style={{ color: palette.text }}
              >
                kuma<span style={{ color: palette.accent }}>.</span>
              </p>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-[#57534E]">
          Hasil unduhan PNG berukuran 1240 × 1748 px (rasio A6 · siap cetak 300 DPI)
        </p>
      </div>
    </div>
  );
}
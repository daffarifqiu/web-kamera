'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export function KumaHeroMorph() {
  const [replayKey, setReplayKey] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsFinished(false);
    const timer = setTimeout(() => setIsFinished(true), 2900);
    return () => clearTimeout(timer);
  }, [replayKey]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({ x: nx, y: ny });
  };

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      className="relative min-h-[100svh] flex flex-col justify-between overflow-hidden bg-[#EFECE6] text-[#1C1B19] pt-20 pb-8 px-5 sm:px-10 select-none"
    >
      <style>{`
        /* 1. Camera Bottom Bar: Muncul bersih -> Zoom-out & memudar setelah tombol ditekan */
        @keyframes kumaDeckZoomOut {
          0% {
            transform: scale(0.96);
            opacity: 0;
          }
          14% {
            transform: scale(1);
            opacity: 1;
          }
          46% {
            transform: scale(1);
            opacity: 1;
          }
          64% {
            transform: scale(0.76);
            opacity: 0;
            filter: blur(4px);
          }
          100% {
            transform: scale(0.76);
            opacity: 0;
          }
        }

        /* 2. Tombol Shutter 3D Terakota: Diam -> Ditekan masuk 3D -> Memantul & bertransformasi jadi titik logo kuma. */
        @keyframes kumaShutter3DMorph {
          0% {
            transform: translate(0px, 0px) scale(0.88);
            box-shadow:
              0 10px 22px rgba(0, 0, 0, 0.55),
              inset 0 2px 3px rgba(255, 255, 255, 0.28),
              inset 0 -3px 6px rgba(0, 0, 0, 0.35);
            border-width: 4px;
            border-color: rgba(247, 244, 239, 0.95);
            opacity: 0;
          }
          14% {
            transform: translate(0px, 0px) scale(1);
            box-shadow:
              0 10px 22px rgba(0, 0, 0, 0.55),
              inset 0 2px 3px rgba(255, 255, 255, 0.28),
              inset 0 -3px 6px rgba(0, 0, 0, 0.35);
            border-width: 4px;
            border-color: rgba(247, 244, 239, 0.95);
            opacity: 1;
          }
          28% {
            transform: translate(0px, 0px) scale(1);
            box-shadow:
              0 10px 22px rgba(0, 0, 0, 0.55),
              inset 0 2px 3px rgba(255, 255, 255, 0.28),
              inset 0 -3px 6px rgba(0, 0, 0, 0.35);
            border-width: 4px;
            border-color: rgba(247, 244, 239, 0.95);
            opacity: 1;
          }
          38% {
            /* Efek 3D ditekan masuk ke dalam */
            transform: translate(0px, 2px) scale(0.82);
            box-shadow:
              0 1px 3px rgba(0, 0, 0, 0.7),
              inset 0 6px 12px rgba(0, 0, 0, 0.65),
              inset 0 -1px 2px rgba(255, 255, 255, 0.12);
            border-width: 3px;
            border-color: rgba(247, 244, 239, 0.75);
            opacity: 1;
          }
          47% {
            /* Rebound setelah ditekan */
            transform: translate(0px, 0px) scale(1.06);
            box-shadow:
              0 8px 18px rgba(160, 62, 45, 0.35),
              inset 0 1px 2px rgba(255, 255, 255, 0.2);
            border-width: 2px;
            border-color: rgba(247, 244, 239, 0.35);
            opacity: 1;
          }
          62% {
            /* Ring putih meluruh & lingkaran meluncur ke posisi titik akhir logo kuma. */
            transform: translate(118px, 14px) scale(0.32);
            box-shadow: none;
            border-width: 0px;
            border-color: transparent;
            opacity: 1;
          }
          72% {
            transform: translate(118px, 14px) scale(0.24);
            opacity: 0;
          }
          100% {
            transform: translate(118px, 14px) scale(0.24);
            opacity: 0;
          }
        }

        /* 3. Kilau Shutter Flash saat tombol mentok ditekan */
        @keyframes kumaShutterFlash {
          0%, 36% {
            opacity: 0;
            transform: scale(0.8);
          }
          40% {
            opacity: 0.85;
            transform: scale(1.25);
          }
          54% {
            opacity: 0;
            transform: scale(1.65);
          }
          100% {
            opacity: 0;
          }
        }

        /* 4. Logo Asli kuma. (Vektor Murni): Terlahir dari tengah lingkaran shutter ke bentuk utuh */
        @keyframes kumaLogoEmerge {
          0%, 46% {
            transform: scale(0.24);
            opacity: 0;
            filter: blur(8px);
          }
          56% {
            opacity: 1;
          }
          82% {
            transform: scale(1.02);
            opacity: 1;
            filter: blur(0px);
          }
          100% {
            transform: scale(1);
            opacity: 1;
            filter: blur(0px);
          }
        }

        .anim-camera-deck {
          animation: kumaDeckZoomOut 2.85s cubic-bezier(0.25, 1, 0.35, 1) forwards;
        }

        .anim-shutter-3d {
          animation: kumaShutter3DMorph 2.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        .anim-shutter-flash {
          animation: kumaShutterFlash 2.85s ease-out forwards;
        }

        .anim-logo-emerge {
          transform-origin: center;
          animation: kumaLogoEmerge 2.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Editorial Warm Scenic Backdrop + Soft Mist Gradient */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <img
          src="https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=80"
          alt=""
          className="w-full h-full object-cover object-center opacity-[0.22] scale-105 filter sepia-[0.25] contrast-[0.95]"
        />
        <div className="kuma-hero-wash absolute inset-0 bg-gradient-to-br from-[#F7F4EF]/90 via-[#F7F4EF]/75 to-[#E8E1D5]/95" />
        <div className="kuma-hero-bottom-fade absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#F7F4EF] to-transparent" />
      </div>

      {/* MAIN ASYMMETRIC EDITORIAL GRID */}
      <div className="relative z-10 max-w-7xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center py-6">
        {/* LEFT COLUMN (Cols 1-5): 3-Phone Cascading Fan dengan Foto Momen Nyata */}
        <div
          className="lg:col-span-5 relative h-[360px] sm:h-[440px] flex items-center justify-center lg:justify-start"
          style={{ perspective: '1200px' }}
        >
          {/* Phone 1 (Belakang Kiri - Horizontal Cover Event) */}
          <div
            style={{
              transform: `translate3d(${-18 + tilt.x * -10}px, ${118 + tilt.y * 8}px, 0px) rotateZ(-62deg)`,
            }}
            className="absolute left-4 sm:left-6 w-[165px] sm:w-[190px] aspect-[9/19] rounded-[30px] bg-[#1C1B19] p-2 shadow-[0_25px_50px_-12px_rgba(28,27,25,0.4)] border border-white/15 transition-transform duration-300 ease-out"
          >
            <div className="w-full h-full rounded-[23px] bg-[#F7F4EF] overflow-hidden flex flex-col items-center justify-center p-3 text-center">
              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#A03E2D] shadow-md mb-2">
                <img
                  src="https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=400&q=80"
                  alt="Wedding Couple"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="font-mono text-[7px] tracking-widest uppercase text-[#A03E2D] font-bold">
                OUR WEDDING DAY
              </span>
              <p className="font-serif text-sm font-bold text-[#1C1B19] mt-0.5">
                Raka &amp; Nadya
              </p>
              <span className="mt-2 px-3 py-1 rounded-full bg-[#1C1B19] text-[#F7F4EF] font-mono text-[7px]">
                BUKA KAMERA →
              </span>
            </div>
          </div>

          {/* Phone 2 (Tengah - Galeri Kuma Masonry Gallery) */}
          <div
            style={{
              transform: `translate3d(${42 + tilt.x * -16}px, ${10 + tilt.y * -10}px, 30px) rotateZ(-28deg)`,
            }}
            className="absolute left-12 sm:left-16 w-[172px] sm:w-[198px] aspect-[9/19] rounded-[30px] bg-[#1C1B19] p-2 shadow-[0_28px_55px_-14px_rgba(28,27,25,0.45)] border border-white/15 transition-transform duration-300 ease-out z-10"
          >
            <div className="w-full h-full rounded-[23px] bg-[#F7F4EF] overflow-hidden flex flex-col p-2.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#DFD9CE]">
                <span className="font-serif font-bold text-[11px] text-[#1C1B19]">
                  Galeri Kuma
                </span>
                <span className="font-mono text-[7px] px-1.5 py-0.5 rounded-full bg-[#A03E2D] text-white">
                  148 FOTO
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 my-2 flex-1 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
                <img
                  src="https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
                <img
                  src="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
                <img
                  src="https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=300&q=80"
                  alt=""
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
              <div className="py-1 rounded-lg bg-[#1C1B19] text-[#F7F4EF] text-center font-mono text-[7px]">
                UNDUH SEMUA HD
              </div>
            </div>
          </div>

          {/* Phone 3 (Depan Tegak - Live Disposable Viewfinder) */}
          <div
            style={{
              transform: `translate3d(${126 + tilt.x * -22}px, ${-28 + tilt.y * -14}px, 60px) rotateZ(0deg)`,
            }}
            className="absolute left-20 sm:left-28 w-[184px] sm:w-[212px] aspect-[9/19.2] rounded-[34px] bg-[#161513] p-2.5 shadow-[0_35px_70px_-15px_rgba(28,27,25,0.55)] border border-white/20 transition-transform duration-300 ease-out z-20"
          >
            <div className="w-full h-full rounded-[26px] bg-[#161513] text-[#F7F4EF] flex flex-col justify-between p-2.5 overflow-hidden">
              <div className="flex flex-col items-center gap-1 pt-0.5">
                <div className="w-14 h-3 rounded-full bg-black border border-white/10" />
                <div className="w-full flex items-center justify-between px-1 font-mono text-[7px] text-[#A8A29E]">
                  <span>Raka &amp; Nadya</span>
                  <span className="text-amber-300 font-bold">19/24 EXP</span>
                </div>
              </div>

              <div className="relative my-1.5 flex-1 rounded-2xl overflow-hidden border border-white/15">
                <img
                  src="https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=500&q=80"
                  alt="Candid Wedding Toast"
                  className="w-full h-full object-cover contrast-[1.06] saturate-[1.1]"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-12 h-12 rounded-full border border-white/45 flex items-center justify-center">
                    <div className="w-1 h-1 rounded-full bg-[#A03E2D]" />
                  </div>
                </div>
                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-sm font-mono text-[7px] text-amber-200">
                  GINGER 400 · FLASH AUTO
                </span>
              </div>

              <div className="pt-1 pb-0.5 flex items-center justify-between px-2">
                <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center font-mono text-[8px]">
                  24
                </span>
                <span className="w-10 h-10 rounded-full bg-[#A03E2D] ring-2 ring-[#F7F4EF] shadow-lg" />
                <span className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center font-mono text-[8px]">
                  ⚡
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (Cols 6-12): 3D Shutter Button Press -> Original kuma. Logo */}
        <div className="lg:col-span-7 flex flex-col items-center lg:items-end text-center lg:text-right space-y-8 lg:pl-10">
          <div
            onClick={() => setReplayKey((k) => k + 1)}
            title="Klik untuk menekan ulang tombol shutter kuma."
            className="group relative w-full max-w-md h-44 sm:h-52 flex items-center justify-center cursor-pointer lg:mr-6"
          >
            {/* 4 Corner Viewfinder Crop Marks */}
            <span
              className={`absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 transition-all duration-700 ${
                isFinished
                  ? 'border-[#1C1B19]/30 translate-x-0 translate-y-0'
                  : 'border-[#A03E2D]/70 translate-x-1.5 translate-y-1.5'
              }`}
            />
            <span
              className={`absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 transition-all duration-700 ${
                isFinished
                  ? 'border-[#1C1B19]/30 translate-x-0 translate-y-0'
                  : 'border-[#A03E2D]/70 -translate-x-1.5 translate-y-1.5'
              }`}
            />
            <span
              className={`absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 transition-all duration-700 ${
                isFinished
                  ? 'border-[#1C1B19]/30 translate-x-0 translate-y-0'
                  : 'border-[#A03E2D]/70 translate-x-1.5 -translate-y-1.5'
              }`}
            />
            <span
              className={`absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 transition-all duration-700 ${
                isFinished
                  ? 'border-[#1C1B19]/30 translate-x-0 translate-y-0'
                  : 'border-[#A03E2D]/70 -translate-x-1.5 -translate-y-1.5'
              }`}
            />

            {/* STAGE 1: Camera Control Bar (24 | [3D Terracotta Shutter] | ⚡) */}
            <div
              key={`deck-${replayKey}`}
              className="anim-camera-deck absolute flex items-center justify-between w-[270px] sm:w-[300px] px-7 py-5 rounded-[34px] bg-[#161513] border border-white/10 shadow-[0_26px_50px_-12px_rgba(22,21,19,0.5)] pointer-events-none"
            >
              {/* Left '24' Exposure Counter Pill */}
              <div className="w-11 h-11 rounded-2xl bg-[#262421] border border-white/10 flex items-center justify-center font-mono text-sm font-bold text-[#F7F4EF] shadow-inner">
                24
              </div>

              {/* Center Spacer (Reserved for the 3D Shutter Button below) */}
              <div className="w-[74px] h-[74px]" />

              {/* Right '⚡' Flash Pill */}
              <div className="w-11 h-11 rounded-2xl bg-[#262421] border border-white/10 flex items-center justify-center text-base shadow-inner">
                <span className="text-amber-400">⚡</span>
              </div>
            </div>

            {/* Subtle Shutter Click Flash Halo */}
            <div
              key={`flash-${replayKey}`}
              className="anim-shutter-flash absolute w-24 h-24 rounded-full bg-[#F7F4EF] blur-md pointer-events-none"
            />

            {/* STAGE 2: Interactive 3D Terracotta Shutter Button (Presses In -> Morphs into Logo) */}
            <div
              key={`btn-${replayKey}`}
              className="anim-shutter-3d absolute w-[74px] h-[74px] rounded-full bg-[#A03E2D] border-solid pointer-events-none z-10"
            />

            {/* STAGE 3: Exact Original Brand Vector Logo kuma. */}
            <svg
              key={`logo-${replayKey}`}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="240 425 625 230"
              className="anim-logo-emerge h-24 sm:h-32 w-auto overflow-visible drop-shadow-[0_12px_28px_rgba(36,35,30,0.08)] transition-transform duration-500 group-hover:scale-[1.02] z-20"
              role="img"
              aria-label="kuma."
            >
              <path className="kuma-logo-word transition-colors duration-300"
                fill="#24231e"
                d="M296.22,555.45c-4,4-7.59,7.42-10.89,11a7.19,7.19,0,0,0-1.55,4c-.24,2.86,0,5.75-.14,8.62a39.84,39.84,0,0,1-.95,7.53c-1.59,6.27-7.22,10.36-13.95,10.44-7.1.09-12.37-3.47-14.19-10a30.05,30.05,0,0,1-1.06-8q-.06-59.4.05-118.8a27.73,27.73,0,0,1,.53-5.53c2-9.73,8.33-14,18.1-12.37,4.51.77,8,3.23,9.42,7.55a36.27,36.27,0,0,1,1.95,10.87c.18,21.49.08,43,.08,64.48,0,1.81,0,3.61,0,6.53,2-1.84,3.22-2.88,4.35-4q16.67-16.71,33.31-33.46c4.4-4.44,9.47-7,15.88-6.42,4.56.39,8.17,2.28,10.19,6.46s1.86,8.63-1.07,12.47a64.59,64.59,0,0,1-6.49,7.11c-6.44,6.25-12.9,12.46-19.51,18.53-2,1.85-2.36,3.5-.93,5.71,1.66,2.55,3.15,5.22,4.93,7.68,6.73,9.33,13.53,18.61,20.32,27.9,11,15,24.28,27.35,41.24,35.24,26.42,12.29,52.93,12.32,79.29-.37a53.94,53.94,0,0,0,7.79-4.75c13.56-9.66,21.66-22.6,23.14-39.34.58-6.56,1-13.16,1.1-19.74.16-12.69,0-25.38,0-38.08,0-1.35,0-2.71,0-4.06.35-10.89,7.66-16.7,18.36-14.53a12.33,12.33,0,0,1,9.18,7.27c.7,1.52,1.24,3.11,2.08,5.25,8.44-9.84,19.18-13.62,31.55-13.14,12.55.49,22.81,5.64,30.56,16.34,1.53-1.75,2.58-3.08,3.76-4.29,14.5-14.84,40.5-15.06,54.56-5.89,9.39,6.12,14.95,14.7,16.24,25.71,1,8.21,1.07,16.52,1.55,24.78.55,9.61.31,19.34,1.79,28.81,4.48,28.72,25.9,44.2,49.83,47.28A76.53,76.53,0,0,0,754,615.68c2.06-.77,4.1-1.62,6.21-2.2A9.4,9.4,0,0,1,770.57,617a8.62,8.62,0,0,1-.49,10.85,27.51,27.51,0,0,1-7.41,6c-15.41,8.53-32.08,11.32-49.49,10.16-9-.59-17.83-1.93-26.29-5.14-29.2-11.08-46.15-32-50.49-63a156.86,156.86,0,0,1-1.14-15.67c-.35-9-.31-17.94-.82-26.89a32.63,32.63,0,0,0-2.33-9.8c-2.69-6.89-9.28-10.55-16.66-9.73-10.73,1.19-17.61,8.48-18.76,20-.22,2.18-.19,4.39-.19,6.59,0,11.85.08,23.69,0,35.54a53.37,53.37,0,0,1-.92,10.08c-1.47,7.29-7.06,11.38-14.75,11.2-8.1-.19-13.34-4.5-14.41-12.16a62.47,62.47,0,0,1-.34-8.61c0-13.37.2-26.74,0-40.1a40.33,40.33,0,0,0-1.91-10.91c-2.28-7.54-7.88-11.32-15.51-11.65-7.26-.32-13.22,2.52-16.95,9.07-3,5.29-3.82,11.12-4,17.11-.26,9-.13,18-1.09,26.85-2.68,24.79-14.31,44.4-35.12,58.42a110.14,110.14,0,0,1-50,18.2c-47.76,5.34-86.06-12.27-116.08-48.93-8.89-10.85-16.79-22.51-25.15-33.79C299,559,297.77,557.46,296.22,555.45Z"
              />
              <path className="kuma-logo-word transition-colors duration-300"
                fill="#24231e"
                d="M763.65,499.68c.79-1.72,1.28-3,1.92-4.16,3.39-6.25,10.31-9.12,17.85-7.46,6.11,1.35,10.11,6.69,10.15,14q.21,39.32.24,78.64a23.68,23.68,0,0,1-.7,6c-1.66,6.29-6.77,10.13-13.42,10.33-7.38.22-12.25-2.91-14.55-9.37-.34-.95-.64-1.9-1-3a4.68,4.68,0,0,0-1.38.63c-12.52,13.09-33.43,15.88-49.81,8.28-18.3-8.49-28-23.4-30.76-42.93-1.94-13.86,1.17-26.86,8.5-38.86A51.29,51.29,0,0,1,746,489a33.36,33.36,0,0,1,12.93,6.72C760.33,496.87,761.72,498.07,763.65,499.68Zm.58,43.08c-1-4.58-1.47-9.36-3.13-13.69-3.68-9.59-11.19-14.73-21.33-15.29-10-.56-18.25,3-23.33,12.12C711,535.72,710.81,546,715,556.16c6.84,16.65,28.67,20.56,41.2,7.62C761.82,558,763.75,550.79,764.23,542.76Z"
              />
              <path className="kuma-logo-word transition-colors duration-300"
                fill="#24231e"
                d="M371.48,527c0-8,.12-15.9,0-23.85-.21-11.42,8.42-18.28,21.35-14.41,6.11,1.83,8.55,6.88,8.79,12.93.21,5.24.07,10.49.07,15.73,0,9.81-.07,19.62,0,29.43a43.84,43.84,0,0,0,.86,8c3.18,16.07,21.15,19.77,32,13.25,5-3,7.49-7.76,8.64-13.2a51.4,51.4,0,0,0,.92-10.07c.11-13-.06-26.05.17-39.07a33.79,33.79,0,0,1,1.94-10.34c1.65-4.73,5.47-7.16,10.46-7.55a30.44,30.44,0,0,1,5.06,0c6.65.59,10.84,4.44,12.06,11a18.94,18.94,0,0,1,.41,3.53c-.1,17.42.34,34.86-.54,52.24-.7,13.7-6.51,25.38-18.07,33.71a49.31,49.31,0,0,1-24,8.87,71.63,71.63,0,0,1-27.17-1.89c-15.82-4.41-31.17-19.54-32.35-39.45-.57-9.62-.65-19.26-.95-28.89Z"
              />
              <path
                fill="#a03e2d"
                d="M830.42,597.61C819.68,597.55,812,589.81,812,579c0-10.37,8.2-18.13,19-18s18.61,8.12,18.48,18.62S841.28,597.68,830.42,597.61Z"
              />
            </svg>
          </div>

          {/* Editorial Headline & Copy */}
          <div className="max-w-lg space-y-4">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#57534E]">
              <span>24 EXPOSURES · ANALOG SOUL</span>
              <span className="w-2 h-2 bg-[#A03E2D] inline-block" />
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-[#1C1B19]">
              Lihat serunya acaramu, dari mata para tamu.
            </h1>

            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              <strong className="text-[#1C1B19]">kuma.</strong> adalah digital disposable
              camera untuk pernikahan dan perayaan intim. Tamu cukup scan QR di meja tanpa
              install aplikasi, memotret dengan jatah 24 ekspose, dan semua momen terkumpul
              hangat dalam <strong className="text-[#1C1B19]">Galeri Kuma</strong>.
            </p>
          </div>

          {/* Primary CTA + Micro-Copy + Social Proof Badge */}
          <div className="flex flex-col items-center lg:items-end space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3">
              <Link
                href="/cara-kerja"
                className="px-6 py-3.5 rounded-full bg-[#F7F4EF]/90 hover:bg-white border border-[#DFD9CE] text-[#1C1B19] font-semibold text-xs sm:text-sm transition"
              >
                Lihat Cara Kerja
              </Link>
              <Link
                href="/create"
                className="px-7 py-3.5 rounded-full bg-[#24231e] hover:bg-[#A03E2D] text-[#F7F4EF] font-semibold text-xs sm:text-sm transition shadow-lg"
              >
                Coba Gratis →
              </Link>
            </div>

            <p className="font-mono text-[11px] text-[#57534E]">
              Mulai dari Rp 49.000 · Gratis untuk 5 tamu pertama
            </p>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7F4EF]/95 border border-[#DFD9CE] shadow-sm font-mono text-[10px] text-[#57534E]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              <span>
                <strong className="text-[#1C1B19]">100+ acara</strong> &amp; ribuan momen
                candid tersimpan rapi
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Cue */}
      <div className="relative z-10 flex flex-col items-center gap-1 text-[#57534E] pt-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.25em]">
          Scroll ke bawah
        </span>
        <span className="text-xs text-[#A03E2D] animate-bounce">⌄</span>
      </div>
    </section>
  );
}
import { useState, useEffect, useRef, useCallback } from 'react';
import { Upload, Download, Music, Loader2, Play, Pause, AlertCircle, Info, X } from 'lucide-react';
import { SiYoutube, SiInstagram, SiFacebook } from 'react-icons/si';

export default function HomePage() {
  const [infoOpen, setInfoOpen] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [sliders, setSliders] = useState({
    speed: 0.75,
    reverb: 60,
    bass: 40,
    echo: 150
  });
  const [toggles, setToggles] = useState({
    stereo: true,
    noise: false
  });
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [ripples, setRipples] = useState<{ id: number, x: number, y: number }[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const nextFile = e.target.files[0];
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (processedUrl) URL.revokeObjectURL(processedUrl);
      setAudioFile(nextFile);
      setFileName(nextFile.name);
      setSourceUrl(URL.createObjectURL(nextFile));
      setProcessedUrl(null);
      setDone(false);
      setProgress(0);
      setRenderError(null);
      setPreviewing(false);
    }
  };

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  useEffect(() => {
    return () => {
      if (processedUrl) URL.revokeObjectURL(processedUrl);
    };
  }, [processedUrl]);

  const togglePreview = async () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      await audioRef.current.play();
      setPreviewing(true);
    } else {
      audioRef.current.pause();
      setPreviewing(false);
    }
  };

  const audioBufferToWav = (buffer: AudioBuffer) => {
    const channelCount = buffer.numberOfChannels;
    const frameCount = buffer.length;
    const bytesPerSample = 2;
    const blockAlign = channelCount * bytesPerSample;
    const arrayBuffer = new ArrayBuffer(44 + frameCount * blockAlign);
    const view = new DataView(arrayBuffer);
    const writeString = (offset: number, value: string) => {
      for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + frameCount * blockAlign, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channelCount, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, frameCount * blockAlign, true);

    let offset = 44;
    for (let frame = 0; frame < frameCount; frame++) {
      for (let channel = 0; channel < channelCount; channel++) {
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[frame]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([arrayBuffer], { type: 'audio/wav' });
  };

  const createProcessedAudio = async (file: File) => {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) throw new Error('Your browser does not support audio processing.');

    const context = new AudioContextClass();
    try {
      const sourceBuffer = await context.decodeAudioData(await file.arrayBuffer());
      const outputLength = Math.ceil(sourceBuffer.length / sliders.speed + sourceBuffer.sampleRate * 2);
      const offline = new OfflineAudioContext(sourceBuffer.numberOfChannels, outputLength, sourceBuffer.sampleRate);
      const source = offline.createBufferSource();
      const bassFilter = offline.createBiquadFilter();
      const dryGain = offline.createGain();
      const reverbGain = offline.createGain();
      const delay = offline.createDelay(1);
      const delayGain = offline.createGain();
      const feedback = offline.createGain();
      const convolver = offline.createConvolver();
      const impulseLength = Math.floor(sourceBuffer.sampleRate * (1.1 + sliders.reverb / 100));
      const impulse = offline.createBuffer(2, impulseLength, sourceBuffer.sampleRate);

      source.buffer = sourceBuffer;
      source.playbackRate.value = sliders.speed;
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 180;
      bassFilter.gain.value = sliders.bass * 0.24;
      dryGain.gain.value = 0.92;
      reverbGain.gain.value = sliders.reverb / 180;
      delay.delayTime.value = sliders.echo / 1000;
      delayGain.gain.value = Math.min(0.5, sliders.echo / 1000);
      feedback.gain.value = 0.2;

      for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
        const impulseData = impulse.getChannelData(channel);
        for (let i = 0; i < impulseLength; i++) {
          impulseData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / impulseLength, 2.2);
        }
      }
      convolver.buffer = impulse;

      source.connect(bassFilter);
      bassFilter.connect(dryGain);
      bassFilter.connect(convolver);
      bassFilter.connect(delay);
      delay.connect(delayGain);
      delayGain.connect(feedback);
      feedback.connect(delay);
      dryGain.connect(offline.destination);
      convolver.connect(reverbGain);
      reverbGain.connect(offline.destination);
      delayGain.connect(offline.destination);

      source.start(0);
      const rendered = await offline.startRendering();
      return audioBufferToWav(rendered);
    } finally {
      await context.close();
    }
  };

  const addRipple = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();
    setRipples(prev => [...prev, { id, x, y }]);
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 600);
  };

  const handleGenerate = async (e: React.MouseEvent<HTMLButtonElement>) => {
    addRipple(e);
    if (!audioFile) return;
    
    setProcessing(true);
    setProgress(0);
    setDone(false);
    setRenderError(null);
    if (processedUrl) URL.revokeObjectURL(processedUrl);
    setProcessedUrl(null);

    const progressTimer = window.setInterval(() => {
      setProgress(current => Math.min(current + 2, 92));
    }, 80);

    try {
      const outputBlob = await createProcessedAudio(audioFile);
      const outputUrl = URL.createObjectURL(outputBlob);
      setProcessedUrl(outputUrl);
      setProgress(100);
      setDone(true);
    } catch (error) {
      setRenderError(error instanceof Error ? error.message : 'Unable to process this audio file.');
    } finally {
      window.clearInterval(progressTimer);
      setProcessing(false);
    }
  };

  const handleSliderChange = (name: keyof typeof sliders) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setSliders(prev => ({ ...prev, [name]: parseFloat(e.target.value) }));
  };

  const handleToggle = (name: keyof typeof toggles) => () => {
    setToggles(prev => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <div className="relative min-h-screen overflow-hidden text-white flex flex-col font-sans selection:bg-pink-500/30">
      {/* Background blobs */}
      <div 
        className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-[100px] pointer-events-none"
        style={{ animation: 'floatBlob 15s ease-in-out infinite' }}
      />
      <div 
        className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-600/20 rounded-full blur-[100px] pointer-events-none"
        style={{ animation: 'floatBlob 12s ease-in-out infinite reverse' }}
      />
      <div 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-purple-600/20 rounded-full blur-[80px] pointer-events-none"
        style={{ animation: 'floatBlob 18s ease-in-out infinite' }}
      />

      {/* Navbar */}
      <nav className="relative z-10 w-full h-16 flex items-center justify-between px-6 bg-white/[0.02] backdrop-blur-md border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <img
            src="/slowedfy-logo.png"
            alt="Slowedfy logo"
            className="w-9 h-9 rounded-xl object-cover border border-white/15 shadow-[0_0_18px_rgba(56,189,248,0.2)]"
          />
          <div className="font-poppins font-bold tracking-wider text-xl bg-gradient-to-r from-blue-400 to-pink-500 bg-clip-text text-transparent">
            Slowedfy
          </div>
        </div>
        <button
          type="button"
          onClick={() => setInfoOpen(true)}
          className="p-2 rounded-full hover:bg-white/10 transition-colors text-white/80"
          aria-label="Open Slowedfy information"
          data-testid="btn-info"
        >
          <Info className="w-5 h-5" />
        </button>
      </nav>

      {infoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="slowedfy-info-title"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className="relative w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-[30px] border border-white/15 bg-[#071227]/90 p-6 sm:p-8 shadow-[0_0_70px_rgba(59,130,246,0.22)]"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="absolute top-4 right-4 rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
              aria-label="Close information"
              data-testid="btn-close-info"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 pr-8 mb-6">
              <img
                src="/slowedfy-logo.png"
                alt="Slowedfy logo"
                className="w-14 h-14 rounded-2xl object-cover border border-white/15"
              />
              <div>
                <h2 id="slowedfy-info-title" className="mt-1 text-2xl font-poppins font-bold bg-gradient-to-r from-blue-300 to-pink-400 bg-clip-text text-transparent">
                  Slowedfy
                </h2>
                <p className="mt-1 text-xs uppercase tracking-[0.2em] text-blue-200/60">About the experience</p>
              </div>
            </div>

            <div className="space-y-6 text-sm leading-7 text-white/70">
              <div>
                <p className="text-base text-white/90">🎧 Slowedfy</p>
                <p className="mt-2">Turn your favorite songs into a beautiful Slowed + Reverb experience.</p>
                <p className="mt-2">Slowedfy is a simple and creative music tool designed to help you transform songs into a Slowed &amp; Reverb version with an atmospheric, dreamy, and relaxing sound.</p>
              </div>

              <div>
                <h3 className="font-semibold text-white/90">✨ What You Can Do</h3>
                <ul className="mt-2 space-y-1">
                  <li>🎵 Create Slowed &amp; Reverb songs</li>
                  <li>🐢 Adjust the playback speed</li>
                  <li>🌌 Add a smooth reverb effect</li>
                  <li>🎧 Create your own unique listening experience</li>
                  <li>⚡ Simple, fast, and easy-to-use interface</li>
                </ul>
              </div>

              <div>
                <h3 className="font-semibold text-white/90">💫 Why Slowedfy?</h3>
                <p className="mt-2">Whether you love chill vibes, nostalgic sounds, late-night music, or dreamy reverb effects, Slowedfy makes it easy to give your music a completely different feel.</p>
              </div>

              <p className="text-center text-blue-100/80">Upload • Customize • Create • Enjoy</p>

              <div className="border-t border-white/10 pt-5 text-center">
                <p className="text-base text-white/90">🪩 Slowedfy</p>
                <p className="mt-1 text-white/60">Your Music. Your Vibe. Your Speed.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 relative z-10">
        <div 
          className="w-full max-w-[480px] bg-white/[0.04] backdrop-blur-[30px] border border-white/[0.08] rounded-[36px] p-8 shadow-[0_0_40px_rgba(59,130,246,0.1)]"
          style={{ animation: 'fadeInUp 0.6s ease-out forwards' }}
        >
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-poppins font-black bg-gradient-to-r from-blue-400 to-pink-500 bg-clip-text text-transparent mb-2">
               Slowedfy
            </h1>
            <p className="text-white/60 text-sm tracking-wide">Create Slowed+Reverb songs</p>
            <div className="w-16 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent mx-auto mt-6" />
          </div>

           {sourceUrl && audioFile && (
             <div className="mt-4 rounded-2xl border border-blue-300/15 bg-blue-400/[0.06] p-4" style={{ animation: 'fadeInUp 0.35s ease-out' }}>
               <div className="flex items-center justify-between gap-3 mb-3">
                 <div className="min-w-0">
                   <p className="text-[11px] uppercase tracking-[0.18em] text-blue-200/60">Song preview</p>
                   <p className="text-sm text-white/80 truncate mt-1">{audioFile.name}</p>
                 </div>
                 <button
                   type="button"
                   onClick={togglePreview}
                   className="shrink-0 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center transition-colors"
                   aria-label={previewing ? 'Pause song preview' : 'Play song preview'}
                   data-testid="btn-preview"
                 >
                   {previewing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                 </button>
               </div>
               <audio
                 ref={audioRef}
                 src={sourceUrl}
                 controls
                 preload="metadata"
                 onPlay={() => setPreviewing(true)}
                 onPause={() => setPreviewing(false)}
                 onEnded={() => setPreviewing(false)}
                 className="w-full h-9 opacity-80"
                 data-testid="audio-preview"
               />
             </div>
           )}

          {/* Upload Zone */}
          <div 
            className={`relative w-full h-32 border-2 border-dashed rounded-[20px] flex flex-col items-center justify-center cursor-pointer transition-all duration-300 ${fileName ? 'border-blue-400/50 bg-blue-400/5' : 'border-blue-400/20 hover:border-blue-400/40 hover:bg-white/5'}`}
            style={!fileName ? { animation: 'uploadPulse 4s infinite' } : {}}
            onClick={() => fileInputRef.current?.click()}
            data-testid="upload-zone"
          >
            <input 
              type="file" 
              accept="audio/*" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleFileChange}
              data-testid="input-file"
            />
            {fileName ? (
              <div className="flex flex-col items-center">
                <Music className="w-8 h-8 text-blue-400 mb-2" />
                <span className="text-sm font-medium bg-white/10 px-3 py-1 rounded-full text-blue-100 max-w-[200px] truncate">
                  {fileName}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center text-white/50">
                <Upload className="w-8 h-8 mb-2" />
                <p className="text-sm">Drop your audio file here</p>
                <p className="text-xs opacity-70 mt-1">or click to browse</p>
              </div>
            )}
          </div>

          {/* Sliders */}
          <div className="mt-8 space-y-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-white/70 font-medium">Speed</span>
                <span className="text-blue-400 font-mono">{sliders.speed.toFixed(2)}x</span>
              </div>
              <input 
                type="range" min="0.25" max="2.0" step="0.05" 
                value={sliders.speed} onChange={handleSliderChange('speed')}
                data-testid="slider-speed"
              />
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-white/70 font-medium">Reverb</span>
                <span className="text-pink-400 font-mono">{sliders.reverb}%</span>
              </div>
              <input 
                type="range" min="0" max="100" step="1" 
                value={sliders.reverb} onChange={handleSliderChange('reverb')}
                data-testid="slider-reverb"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-white/70 font-medium">Bass Boost</span>
                <span className="text-purple-400 font-mono">{sliders.bass}%</span>
              </div>
              <input 
                type="range" min="0" max="100" step="1" 
                value={sliders.bass} onChange={handleSliderChange('bass')}
                data-testid="slider-bass"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-white/70 font-medium">Echo Delay</span>
                <span className="text-blue-400 font-mono">{sliders.echo}ms</span>
              </div>
              <input 
                type="range" min="0" max="500" step="10" 
                value={sliders.echo} onChange={handleSliderChange('echo')}
                data-testid="slider-echo"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="mt-8 flex gap-4">
            <div className="flex-1 bg-white/5 rounded-2xl p-4 flex items-center justify-between border border-white/[0.04]">
              <span className="text-sm text-white/80">Stereo</span>
              <button 
                className={`w-12 h-6 rounded-full relative transition-colors duration-300 ${toggles.stereo ? 'bg-gradient-to-r from-blue-500 to-pink-500' : 'bg-white/10'}`}
                onClick={handleToggle('stereo')}
                data-testid="toggle-stereo"
              >
                <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform duration-300 ${toggles.stereo ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
            <div className="flex-1 bg-white/5 rounded-2xl p-4 flex items-center justify-between border border-white/[0.04]">
              <span className="text-sm text-white/80">Noise Red.</span>
              <button 
                className={`w-12 h-6 rounded-full relative transition-colors duration-300 ${toggles.noise ? 'bg-gradient-to-r from-blue-500 to-pink-500' : 'bg-white/10'}`}
                onClick={handleToggle('noise')}
                data-testid="toggle-noise"
              >
                <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform duration-300 ${toggles.noise ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

          {/* Action Button */}
          <div className="mt-8 relative">
            <button 
              className={`w-full h-14 rounded-2xl font-semibold text-lg flex items-center justify-center gap-3 transition-all duration-200 overflow-hidden
                ${!fileName ? 'opacity-50 cursor-not-allowed bg-white/10 text-white/50' : 'bg-gradient-to-r from-blue-500 to-pink-500 hover:scale-[1.02] active:scale-[0.97] text-white shadow-[0_0_20px_rgba(236,72,153,0.3)] hover:shadow-[0_0_30px_rgba(59,130,246,0.6)]'}`}
              style={fileName && !processing ? { animation: 'buttonPulse 3s infinite' } : {}}
              onClick={handleGenerate}
              disabled={!fileName || processing}
              data-testid="btn-generate"
            >
              {ripples.map(ripple => (
                <span
                  key={ripple.id}
                  className="absolute bg-white/30 rounded-full pointer-events-none"
                  style={{
                    left: ripple.x,
                    top: ripple.y,
                    width: 20,
                    height: 20,
                    marginTop: -10,
                    marginLeft: -10,
                    animation: 'ripple 0.6s linear forwards'
                  }}
                />
              ))}
              {processing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Music className="w-5 h-5" />
                  <span>Generate Audio</span>
                </>
              )}
            </button>
          </div>

          {/* Progress / Result */}
          {processing && (
            <div className="mt-6">
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-400 via-pink-500 to-blue-400 rounded-full bg-[length:200%_100%]"
                  style={{ width: `${progress}%`, animation: 'progressShimmer 2s linear infinite' }}
                />
              </div>
              <div className="text-center text-xs text-white/50 mt-2 font-mono">{progress}%</div>
            </div>
          )}

           {renderError && (
             <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-100" role="alert">
               <AlertCircle className="w-5 h-5 shrink-0 text-red-300" />
               <span>{renderError}</span>
             </div>
           )}

           {done && processedUrl && (
            <div className="mt-6 bg-white/5 border border-white/10 rounded-2xl p-4" style={{ animation: 'fadeInUp 0.4s ease-out' }}>
              <div className="flex justify-center items-end gap-1 h-12 mb-4">
                {[...Array(20)].map((_, i) => (
                  <div 
                    key={i} 
                    className="w-1.5 bg-gradient-to-t from-blue-500 to-pink-500 rounded-full"
                    style={{ 
                      height: '10px',
                      animation: `waveBar ${0.8 + Math.random() * 0.5}s ease-in-out infinite alternate`,
                      animationDelay: `${i * 0.05}s`
                    }}
                  />
                ))}
              </div>
               <div className="mb-4">
                 <p className="text-[11px] uppercase tracking-[0.18em] text-white/40 mb-2">Processed preview</p>
                 <audio
                   src={processedUrl}
                   controls
                   preload="metadata"
                   className="w-full h-9 opacity-80"
                   data-testid="audio-processed-preview"
                 />
               </div>
              <button 
                 type="button"
                 onClick={() => {
                   const link = document.createElement('a');
                   link.href = processedUrl;
                   const baseName = (audioFile?.name ?? 'slowedfy-track').replace(/\.[^/.]+$/, '');
                   link.download = `${baseName}-slowedfy.wav`;
                   link.click();
                 }}
                className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors border border-white/5"
                data-testid="btn-download"
              >
                <Download className="w-4 h-4" />
                 Download Song
              </button>
            </div>
          )}

        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full py-8 flex flex-col items-center gap-4 border-t border-white/[0.04] bg-black/20">
        <div className="flex gap-4">
          <a 
            href="https://www.youtube.com/@GW_IMRAN" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-[#FF0000]/20 hover:text-[#FF0000] hover:shadow-[0_0_15px_rgba(255,0,0,0.5)] transition-all duration-300"
            data-testid="link-youtube"
          >
            <SiYoutube className="w-5 h-5" />
          </a>
          <a 
            href="https://www.instagram.com/gw_imran_23/?hl=am-et" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-[#E1306C]/20 hover:text-[#E1306C] hover:shadow-[0_0_15px_rgba(225,48,108,0.5)] transition-all duration-300"
            data-testid="link-instagram"
          >
            <SiInstagram className="w-5 h-5" />
          </a>
          <a 
            href="https://www.facebook.com/gwimran23/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-[#1877F2]/20 hover:text-[#1877F2] hover:shadow-[0_0_15px_rgba(24,119,242,0.5)] transition-all duration-300"
            data-testid="link-facebook"
          >
            <SiFacebook className="w-5 h-5" />
          </a>
        </div>
        <div className="flex items-center gap-2 text-xs text-white/40 tracking-wider">
          <img
            src="/slowedfy-logo.png"
            alt=""
            aria-hidden="true"
            className="w-7 h-7 rounded-lg object-cover border border-white/10"
          />
          <p>Slowedfy · Developed and maintained by GW IMRAN</p>
        </div>
      </footer>
    </div>
  );
}

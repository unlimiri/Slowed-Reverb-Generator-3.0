import { useState, useEffect, useRef, useCallback } from 'react';
import { Upload, Download, Music, Loader2, Menu } from 'lucide-react';
import { SiYoutube, SiInstagram, SiFacebook } from 'react-icons/si';

export default function HomePage() {
  const [fileName, setFileName] = useState<string | null>(null);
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
  const [ripples, setRipples] = useState<{ id: number, x: number, y: number }[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFileName(e.target.files[0].name);
      setDone(false);
      setProgress(0);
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

  const handleGenerate = (e: React.MouseEvent<HTMLButtonElement>) => {
    addRipple(e);
    if (!fileName) return;
    
    setProcessing(true);
    setProgress(0);
    setDone(false);
  };

  useEffect(() => {
    if (processing) {
      const interval = setInterval(() => {
        setProgress(p => {
          if (p >= 100) {
            clearInterval(interval);
            setProcessing(false);
            setDone(true);
            return 100;
          }
          return p + 2;
        });
      }, 80);
      return () => clearInterval(interval);
    }
  }, [processing]);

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
        <div className="font-poppins font-bold tracking-wider text-xl bg-gradient-to-r from-blue-400 to-pink-500 bg-clip-text text-transparent">
          GW IMRAN
        </div>
        <button className="p-2 rounded-full hover:bg-white/10 transition-colors" data-testid="btn-menu">
          <Menu className="w-6 h-6 text-white/80" />
        </button>
      </nav>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 relative z-10">
        <div 
          className="w-full max-w-[480px] bg-white/[0.04] backdrop-blur-[30px] border border-white/[0.08] rounded-[36px] p-8 shadow-[0_0_40px_rgba(59,130,246,0.1)]"
          style={{ animation: 'fadeInUp 0.6s ease-out forwards' }}
        >
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-poppins font-black bg-gradient-to-r from-blue-400 to-pink-500 bg-clip-text text-transparent mb-2">
              Slowed + Reverb
            </h1>
            <p className="text-white/60 text-sm tracking-wide">Audio Effect Generator</p>
            <div className="w-16 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent mx-auto mt-6" />
          </div>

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

          {done && (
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
              <button 
                className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors border border-white/5"
                data-testid="btn-download"
              >
                <Download className="w-4 h-4" />
                Download Track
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
        <p className="text-xs text-white/40 tracking-wider">
          Developed and maintained by GW IMRAN
        </p>
      </footer>
    </div>
  );
}

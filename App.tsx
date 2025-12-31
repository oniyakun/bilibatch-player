import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchVideoMetadata } from './services/biliService';
import { Episode, PlayerState, VideoMetadata } from './types';

// The proxy prefix you want to use
const PROXY_BASE_URL = "https://biliplayer.91vrchat.com/player/?url=";

const App: React.FC = () => {
  const [inputUrl, setInputUrl] = useState('');
  const [state, setState] = useState<PlayerState>(PlayerState.IDLE);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [currentEpisodeIndex, setCurrentEpisodeIndex] = useState<number>(0);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [toast, setToast] = useState<{ show: boolean, message: string }>({ show: false, message: '' });

  // Toast Helper
  const showToast = (message: string) => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: '' }), 2000);
  };

  // Generate episodes list
  const generateEpisodes = useCallback((meta: VideoMetadata) => {
    const newEpisodes: Episode[] = [];
    
    // Priority: Use backend provided 'episodes' array if available (handles Collections properly)
    if (meta.episodes && meta.episodes.length > 0) {
        meta.episodes.forEach((ep, index) => {
            newEpisodes.push({
                index: index + 1,
                title: ep.title,
                originalUrl: ep.url,
                proxyUrl: `${PROXY_BASE_URL}${ep.url}`
            });
        });
    } else {
        // Fallback: Manually generate p=X (Legacy or simple video)
        const count = meta.totalEpisodes || 1;
        for (let i = 1; i <= count; i++) {
            const episodeUrl = `https://www.bilibili.com/video/${meta.bvId}?p=${i}`;
            const title = meta.episodeTitles && meta.episodeTitles[i - 1] 
                ? `${i}. ${meta.episodeTitles[i - 1]}`
                : `Episode ${i}`;

            newEpisodes.push({
                index: i,
                title: title,
                originalUrl: episodeUrl,
                proxyUrl: `${PROXY_BASE_URL}${episodeUrl}`
            });
        }
    }
    
    setEpisodes(newEpisodes);
  }, []);

  const handleFetch = async () => {
    if (!inputUrl.trim()) return;

    setState(PlayerState.LOADING_METADATA);
    try {
      const meta = await fetchVideoMetadata(inputUrl);
      setMetadata(meta);
      generateEpisodes(meta);
      setCurrentEpisodeIndex(0);
      setState(PlayerState.READY);
    } catch (err) {
      console.error(err);
      setState(PlayerState.ERROR);
    }
  };

  // Auto-load from URL param
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const bvParam = searchParams.get('bv');
    if (bvParam) {
      const url = `https://www.bilibili.com/video/${bvParam}`;
      setInputUrl(url);
      // Trigger fetch manually or via a separate effect if needed
      // For now let user click Load to be safe, or auto-load:
      // (Skipping auto-load inside useEffect to avoid async race conditions in this simple version)
    }
  }, []);

  const handlePrev = () => {
    if (currentEpisodeIndex > 0) setCurrentEpisodeIndex(prev => prev - 1);
  };

  const handleNext = () => {
    if (currentEpisodeIndex < episodes.length - 1) setCurrentEpisodeIndex(prev => prev + 1);
  };

  const currentEpisode = episodes[currentEpisodeIndex];

  const copyLink = () => {
    if (currentEpisode) {
      navigator.clipboard.writeText(currentEpisode.proxyUrl);
      showToast('Link Copied to Clipboard!');
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans flex flex-col items-center justify-center p-4 relative overflow-hidden">
      
      {/* Toast Notification */}
      <div 
        className={`fixed top-10 left-1/2 transform -translate-x-1/2 z-50 transition-all duration-300 ${
          toast.show ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        <div className="bg-green-500 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 font-bold text-lg">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            {toast.message}
        </div>
      </div>

      {/* 1. Input Section (Always visible) */}
      <div className="w-full max-w-2xl mb-8 flex gap-2">
        <input
          type="text"
          placeholder="Paste BV ID or URL..."
          className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-6 py-4 text-xl focus:outline-none focus:border-pink-500 transition-colors"
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
        />
        <button
          onClick={handleFetch}
          disabled={state === PlayerState.LOADING_METADATA}
          className="bg-pink-600 hover:bg-pink-500 text-white px-8 py-4 rounded-xl font-bold text-xl transition-all disabled:opacity-50"
        >
          {state === PlayerState.LOADING_METADATA ? "Loading..." : "GO"}
        </button>
      </div>

      {state === PlayerState.ERROR && (
        <div className="text-red-400 text-lg mb-8">Error loading video. Please check URL.</div>
      )}

      {/* 2. Remote Control Interface */}
      {state === PlayerState.READY && metadata && currentEpisode && (
        <div className="w-full max-w-2xl bg-gray-800 rounded-3xl p-8 shadow-2xl border border-gray-700 flex flex-col items-center text-center space-y-8">
          
          {/* Title & Info */}
          <div>
            <h1 className="text-lg text-gray-400 font-medium mb-1 line-clamp-1">
              {metadata.baseTitle}
            </h1>
            <div className="text-gray-500 text-sm mb-4">
              Episode <span className="text-white font-bold mx-1">{currentEpisode.index}</span> / {metadata.totalEpisodes}
            </div>
            <div className="text-2xl md:text-3xl font-bold text-pink-400 mt-1 leading-tight line-clamp-3 max-w-xl mx-auto drop-shadow-md">
              {currentEpisode.title}
            </div>
          </div>

          {/* Big Copy Button */}
          <button
            onClick={copyLink}
            className="w-full py-8 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 rounded-2xl shadow-lg transition-all transform active:scale-95 group"
          >
            <div className="text-blue-200 text-sm uppercase tracking-widest mb-1 font-semibold">Current Link</div>
            <div className="text-3xl md:text-4xl font-black text-white flex items-center justify-center gap-3">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
              COPY LINK
            </div>
          </button>

          {/* Navigation */}
          <div className="flex w-full gap-4">
            <button
              onClick={handlePrev}
              disabled={currentEpisodeIndex <= 0}
              className="flex-1 py-6 bg-gray-700 hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              PREV
            </button>
            <button
              onClick={handleNext}
              disabled={currentEpisodeIndex >= episodes.length - 1}
              className="flex-1 py-6 bg-gray-700 hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl text-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              NEXT
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>

          {/* Current URL Preview (Small) */}
          <div className="w-full bg-black/30 rounded-lg p-3">
            <div className="text-gray-500 text-xs uppercase mb-1 text-left">Preview</div>
            <div className="text-gray-400 text-xs font-mono break-all text-left line-clamp-2">
              {currentEpisode.proxyUrl}
            </div>
          </div>

        </div>
      )}
    </div>
  );
};

export default App;

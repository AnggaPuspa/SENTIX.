"use client";

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, MessageCircle, AlertCircle, Loader2, ThumbsUp, ThumbsDown, Minus, ArrowRight, Upload, FileText, PieChart, Table2, X, Link2, AlertTriangle, CheckCircle2, Download } from 'lucide-react';
import { cn } from '@/lib/utils';
import * as XLSX from 'xlsx';

interface AnalysisResult {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number;
  details: { label: string; score: number }[];
}

interface BatchResult {
  text: string;
  sentiment: string;
  confidence: number;
  error?: string;
}

interface BatchSummary {
  total: number;
  positive: number;
  negative: number;
  neutral: number;
  error: number;
}

interface BatchResponse {
  results: BatchResult[];
  summary: BatchSummary;
  percentages: {
    positive: string;
    negative: string;
    neutral: string;
  };
}

const LOCAL_SCRAPER_URL = 'http://localhost:5000';

export default function SentimentDemo() {
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  
  // Batch Analysis State
  const [mode, setMode] = useState<'single' | 'batch' | 'tiktok'>('single');
  const [batchResults, setBatchResults] = useState<BatchResponse | null>(null);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchTotal, setBatchTotal] = useState(0);
  const [estimatedTime, setEstimatedTime] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // TikTok URL State
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [msToken, setMsToken] = useState('');
  const [scraperStatus, setScraperStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [scrapeStep, setScrapeStep] = useState<'idle' | 'scraping' | 'analyzing' | 'done'>('idle');
  const [scrapedCount, setScrapedCount] = useState(0);
  const [scrapeLogs, setScrapeLogs] = useState<string[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [scrapedComments, setScrapedComments] = useState<any[]>([]); // Full comment data with metadata
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [uploadedCsvData, setUploadedCsvData] = useState<any[]>([]); // Full CSV row data for batch mode

  // Check local scraper status
  const checkScraperStatus = async () => {
    setScraperStatus('checking');
    try {
      const response = await fetch(`${LOCAL_SCRAPER_URL}/health`, { 
        method: 'GET',
        signal: AbortSignal.timeout(3000)
      });
      if (response.ok) {
        setScraperStatus('online');
      } else {
        setScraperStatus('offline');
      }
    } catch {
      setScraperStatus('offline');
    }
  };

  // Run TikTok scrape + analyze with SSE streaming
  const handleTikTokAnalyze = async () => {
    if (!tiktokUrl.trim() || !msToken.trim()) return;
    
    setIsLoading(true);
    setError('');
    setBatchResults(null);
    setScrapeStep('scraping');
    setScrapeLogs([]);
    setScrapedCount(0);
    setScrapedComments([]);

    try {
      // Build SSE URL with query params
      const sseUrl = `${LOCAL_SCRAPER_URL}/scrape-stream?url=${encodeURIComponent(tiktokUrl)}&ms_token=${encodeURIComponent(msToken)}&max_comments=500`;
      
      // Create EventSource for SSE
      const eventSource = new EventSource(sseUrl);
      
      await new Promise<void>((resolve, reject) => {
        eventSource.onmessage = async (event) => {
          try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'ping') return; // Ignore keepalive
            
            if (data.type === 'result') {
              // Final result received
              eventSource.close();
              
              if (data.texts && data.texts.length > 0) {
                setScrapedCount(data.count);
                setScrapedComments(data.comments || []); // Store full comment data
                setScrapeStep('analyzing');
                
                // Step 2: Send to AI model for analysis
                const analyzeResponse = await fetch('/api/analyze-batch', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ texts: data.texts }),
                });

                const analyzeData = await analyzeResponse.json();

                if (!analyzeResponse.ok) {
                  throw new Error(analyzeData.error || 'Analysis failed');
                }

                setBatchResults(analyzeData);
                setScrapeStep('done');
                resolve();
              } else if (data.error) {
                reject(new Error(data.error));
              } else {
                reject(new Error('No comments found in this video'));
              }
            } else {
              // Log message - add to state
              setScrapeLogs(prev => [...prev, data.message]);
            }
          } catch (e: any) {
            eventSource.close();
            reject(e);
          }
        };
        
        eventSource.onerror = (err) => {
          eventSource.close();
          reject(new Error('Connection to local scraper lost'));
        };
      });

    } catch (err: any) {
      setError(err.message);
      setScrapeStep('idle');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!text.trim()) return;

    setIsLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
      }

      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const parseCSV = (content: string): { texts: string[], rows: any[] } => {
    const lines = content.split('\n').filter(line => line.trim());
    const texts: string[] = [];
    const rows: any[] = [];
    
    for (const line of lines) {
      // Parse CSV, handle quoted fields
      const regex = /(?:^|,)(?:"([^"]*(?:""[^"]*)*)"|([^,]*))/g;
      const fields: string[] = [];
      let match;
      
      while ((match = regex.exec(line)) !== null) {
        const value = match[1] !== undefined ? match[1].replace(/""/g, '"') : match[2];
        fields.push(value || '');
      }
      
      // Format: video_id, comment_id, text, likes, username, nickname, timestamp
      if (fields.length >= 3 && fields[2]) {
        texts.push(fields[2]);
        rows.push({
          video_id: fields[0] || '',
          comment_id: fields[1] || '',
          text: fields[2] || '',
          likes_count: parseInt(fields[3]) || 0,
          author_username: fields[4] || '',
          author_nickname: fields[5] || '',
          create_time: fields[6] || ''
        });
      }
    }
    
    return { texts, rows };
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setError('');
    setBatchResults(null);
    setBatchProgress(0);
    setUploadedCsvData([]);

    try {
      const content = await file.text();
      const { texts, rows } = parseCSV(content);
      
      if (texts.length === 0) {
        throw new Error('No valid texts found in CSV. Make sure comment is in 3rd column.');
      }

      setUploadedCsvData(rows); // Store full CSV data
      setBatchTotal(texts.length);
      
      // Estimate time
      const estSeconds = Math.ceil(texts.length / 100) * 5; // ~5s per 100 batch
      setEstimatedTime(estSeconds < 60 ? `~${estSeconds}s` : `~${Math.ceil(estSeconds / 60)}m`);

      // Send to batch API
      const response = await fetch('/api/analyze-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Batch analysis failed');
      }

      setBatchResults(data);
      setBatchProgress(100);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getSentimentBg = (sentiment: string) => {
    switch (sentiment) {
      case 'positive': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'negative': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'neutral': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      default: return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto perspective-1000">
      {/* Mega Card Container */}
      <motion.div 
        initial={{ opacity: 0, rotateX: 20, y: 100 }}
        whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-10 bg-[#0A0A0A] rounded-[2rem] border border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Dynamic Glow Gradient */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[300px] bg-gradient-to-b from-purple-900/20 to-transparent opacity-50 blur-3xl pointer-events-none" />

        {/* Card Header / Tabs */}
        <div className="flex items-center justify-between p-2 m-2 bg-white/5 rounded-[1.5rem] border border-white/5 relative z-20 backdrop-blur-sm">
            <div className="flex gap-1">
                <button
                onClick={() => { setMode('single'); setBatchResults(null); setResult(null); setScrapeStep('idle'); }}
                className={cn(
                    "px-4 md:px-6 py-3 rounded-[1.2rem] text-xs md:text-sm font-bold tracking-wide transition-all duration-300 flex items-center gap-2",
                    mode === 'single' 
                    ? "bg-white text-black shadow-lg scale-100" 
                    : "text-white/60 hover:text-white hover:bg-white/5 scale-95"
                )}
                >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden md:inline">SINGLE INPUT</span>
                <span className="md:hidden">TEXT</span>
                </button>
                <button
                onClick={() => { setMode('batch'); setResult(null); setBatchResults(null); setScrapeStep('idle'); }}
                className={cn(
                    "px-4 md:px-6 py-3 rounded-[1.2rem] text-xs md:text-sm font-bold tracking-wide transition-all duration-300 flex items-center gap-2",
                    mode === 'batch' 
                    ? "bg-white text-black shadow-lg scale-100" 
                    : "text-white/60 hover:text-white hover:bg-white/5 scale-95"
                )}
                >
                <FileText className="w-4 h-4" />
                <span className="hidden md:inline">BATCH CSV</span>
                <span className="md:hidden">CSV</span>
                </button>
                <button
                onClick={() => { setMode('tiktok'); setResult(null); setBatchResults(null); setScrapeStep('idle'); checkScraperStatus(); }}
                className={cn(
                    "px-4 md:px-6 py-3 rounded-[1.2rem] text-xs md:text-sm font-bold tracking-wide transition-all duration-300 flex items-center gap-2",
                    mode === 'tiktok' 
                    ? "bg-white text-black shadow-lg scale-100" 
                    : "text-white/60 hover:text-white hover:bg-white/5 scale-95"
                )}
                >
                <Link2 className="w-4 h-4" />
                <span className="hidden md:inline">TIKTOK URL</span>
                <span className="md:hidden">URL</span>
                </button>
            </div>
            
            {/* System Status / Decorative */}
            <div className="hidden md:flex items-center gap-3 px-6">
                <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500/50" />
                    <div className="w-1.5 h-1.5 rounded-full bg-yellow-500/50" />
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500/50" />
                </div>
                <div className="text-[10px] font-mono text-white/30 tracking-widest">SENTIX v1.0.5</div>
            </div>
        </div>

        {/* Main Content Area */}
        <div className="p-4 md:p-8 relative z-10 min-h-[400px] flex flex-col justify-center">
            
            {/* Input Section */}
            <AnimatePresence mode="wait">
                {mode === 'single' ? (
                    <motion.div 
                        key="single"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-4"
                    >
                         <div className="relative group">
                            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/10 to-blue-500/10 rounded-3xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                            <textarea
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                placeholder="Tulis komentar atau kalimat di sini untuk dianalisis..."
                                className="w-full h-48 bg-[#0F0F0F] border border-white/5 rounded-3xl p-8 text-xl text-white placeholder:text-white/20 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/20 resize-none transition-all font-light leading-relaxed relative z-10"
                            />
                            <div className="absolute bottom-6 right-6 z-20 text-xs font-mono text-white/20 bg-black/50 px-2 py-1 rounded backdrop-blur-md">
                                {text.length} chars
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                onClick={handleAnalyze}
                                disabled={isLoading || !text.trim()}
                                className="group relative overflow-hidden rounded-full bg-white pl-8 pr-2 py-2 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all w-full md:w-auto"
                            >
                                <div className="flex items-center gap-4 justify-between">
                                    <span className="text-black font-bold tracking-wider text-sm">
                                        {isLoading ? "PROCESSING SYSTEM..." : "RUN ANALYSIS"}
                                    </span>
                                    <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                                         {isLoading ? <Loader2 className="w-5 h-5 text-white animate-spin" /> : <ArrowRight className="w-5 h-5 text-white -rotate-45 group-hover:rotate-0 transition-transform" /> }
                                    </div>
                                </div>
                            </button>
                        </div>
                    </motion.div>
                ) : mode === 'batch' ? (
                    <motion.div 
                        key="batch"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3 }}
                        className="h-full flex flex-col justify-center"
                    >
                        <div 
                            onClick={() => fileInputRef.current?.click()}
                            className="bg-[#0F0F0F] border-2 border-dashed border-white/10 rounded-3xl p-12 text-center hover:border-white/30 transition-all cursor-pointer group relative overflow-hidden"
                        >
                             <input type="file" accept=".csv" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
                             
                             <div className="absolute inset-0 bg-gradient-to-tr from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                             
                             <div className="relative z-10 space-y-4">
                                {isLoading ? (
                                    <div className="flex flex-col items-center gap-4">
                                        <Loader2 className="w-12 h-12 text-purple-500 animate-spin" />
                                        <div className="text-white/60 font-mono text-sm">PROCESSING {batchTotal} DATA POINTS...</div>
                                        <div className="w-64 h-1 bg-white/5 rounded-full overflow-hidden">
                                            <motion.div 
                                                className="h-full bg-purple-500"
                                                initial={{ width: 0 }}
                                                animate={{ width: "100%" }}
                                                transition={{ duration: 20 }} // Fake progress fallback
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-110 transition-transform duration-300 border border-white/5">
                                            <Upload className="w-8 h-8 text-white/40" />
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-bold text-white mb-1">Upload Dataset CSV</h3>
                                            <p className="text-white/40 text-sm">Format: Text content in 3rd column</p>
                                        </div>
                                    </>
                                )}
                             </div>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div 
                        key="tiktok"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-6"
                    >
                        {/* Scraper Status Banner */}
                        <div className={cn(
                            "p-4 rounded-2xl border flex items-center gap-3",
                            scraperStatus === 'online' ? "bg-emerald-500/10 border-emerald-500/20" :
                            scraperStatus === 'offline' ? "bg-rose-500/10 border-rose-500/20" :
                            "bg-white/5 border-white/10"
                        )}>
                            {scraperStatus === 'checking' && <Loader2 className="w-5 h-5 text-white/50 animate-spin" />}
                            {scraperStatus === 'online' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                            {scraperStatus === 'offline' && <AlertTriangle className="w-5 h-5 text-rose-500" />}
                            <div className="flex-1">
                                <div className={cn(
                                    "text-sm font-medium",
                                    scraperStatus === 'online' ? "text-emerald-400" :
                                    scraperStatus === 'offline' ? "text-rose-400" : "text-white/60"
                                )}>
                                    {scraperStatus === 'checking' && "Checking local scraper..."}
                                    {scraperStatus === 'online' && "Local Scraper Connected"}
                                    {scraperStatus === 'offline' && "Local Scraper Offline"}
                                </div>
                                {scraperStatus === 'offline' && (
                                    <p className="text-xs text-white/40 mt-1">
                                        Jalankan <code className="bg-white/10 px-1 rounded">python server.py</code> di folder local_scraper
                                    </p>
                                )}
                            </div>
                            <button 
                                onClick={checkScraperStatus}
                                className="text-xs text-white/40 hover:text-white transition-colors"
                            >
                                Refresh
                            </button>
                        </div>

                        {/* ms_token Input */}
                        <div className="space-y-2">
                            <label className="text-xs text-white/40 uppercase tracking-wider flex items-center gap-2">
                                <span>ms_token</span>
                                <a href="https://www.tiktok.com" target="_blank" className="text-purple-400 hover:text-purple-300">(Get from TikTok cookies)</a>
                            </label>
                            <input
                                type="password"
                                value={msToken}
                                onChange={(e) => setMsToken(e.target.value)}
                                placeholder="Paste msToken dari cookies TikTok..."
                                disabled={scraperStatus !== 'online'}
                                className="w-full bg-[#0F0F0F] border border-white/5 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-white/20 font-mono transition-all disabled:opacity-50"
                            />
                        </div>

                        {/* URL Input */}
                        <div className="relative group">
                            <div className="absolute inset-0 bg-gradient-to-r from-pink-500/10 to-purple-500/10 rounded-2xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                            <input
                                type="url"
                                value={tiktokUrl}
                                onChange={(e) => setTiktokUrl(e.target.value)}
                                placeholder="Paste TikTok video URL..."
                                disabled={scraperStatus !== 'online'}
                                className="w-full bg-[#0F0F0F] border border-white/5 rounded-2xl px-6 py-5 text-lg text-white placeholder:text-white/20 focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/20 transition-all font-light relative z-10 disabled:opacity-50"
                            />
                        </div>

                        {/* Progress Steps */}
                        {scrapeStep !== 'idle' && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-4 text-sm">
                                    <div className={cn("flex items-center gap-2", scrapeStep === 'scraping' ? "text-purple-400" : scrapeStep === 'done' || scrapeStep === 'analyzing' ? "text-emerald-400" : "text-white/30")}>
                                        {scrapeStep === 'scraping' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                                        Scraping
                                    </div>
                                    <div className="w-8 h-px bg-white/10" />
                                    <div className={cn("flex items-center gap-2", scrapeStep === 'analyzing' ? "text-purple-400" : scrapeStep === 'done' ? "text-emerald-400" : "text-white/30")}>
                                        {scrapeStep === 'analyzing' ? <Loader2 className="w-4 h-4 animate-spin" /> : scrapeStep === 'done' ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4" />}
                                        Analyzing
                                    </div>
                                    <div className="w-8 h-px bg-white/10" />
                                    <div className={cn("flex items-center gap-2", scrapeStep === 'done' ? "text-emerald-400" : "text-white/30")}>
                                        {scrapeStep === 'done' ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4" />}
                                        Done
                                    </div>
                                    {scrapedCount > 0 && <span className="ml-auto text-white/40 font-mono">{scrapedCount} comments</span>}
                                </div>

                                {/* Terminal Log Display */}
                                {scrapeLogs.length > 0 && (
                                    <div className="bg-black/60 border border-white/5 rounded-xl overflow-hidden">
                                        <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border-b border-white/5">
                                            <div className="flex gap-1">
                                                <div className="w-2 h-2 rounded-full bg-red-500/60" />
                                                <div className="w-2 h-2 rounded-full bg-yellow-500/60" />
                                                <div className="w-2 h-2 rounded-full bg-green-500/60" />
                                            </div>
                                            <span className="text-[10px] font-mono text-white/30 uppercase tracking-wider">Scraper Terminal</span>
                                        </div>
                                        <div className="max-h-[150px] overflow-y-auto p-3 font-mono text-xs space-y-0.5" data-lenis-prevent>
                                            {scrapeLogs.map((log, i) => (
                                                <div 
                                                    key={i} 
                                                    className={cn(
                                                        "whitespace-pre-wrap",
                                                        log.includes('[OK]') ? "text-emerald-400" :
                                                        log.includes('[ERROR]') || log.includes('[SESSION ERROR]') ? "text-rose-400" :
                                                        log.includes('[COOLDOWN]') || log.includes('[AUTO-STOP]') ? "text-amber-400" :
                                                        log.includes('[DONE]') ? "text-emerald-400 font-bold" :
                                                        "text-white/60"
                                                    )}
                                                >
                                                    {log}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Submit Button */}
                        <div className="flex justify-end">
                            <button
                                onClick={handleTikTokAnalyze}
                                disabled={isLoading || !tiktokUrl.trim() || !msToken.trim() || scraperStatus !== 'online'}
                                className="group relative overflow-hidden rounded-full bg-white pl-8 pr-2 py-2 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all w-full md:w-auto"
                            >
                                <div className="flex items-center gap-4 justify-between">
                                    <span className="text-black font-bold tracking-wider text-sm">
                                        {isLoading ? "PROCESSING..." : "SCRAPE & ANALYZE"}
                                    </span>
                                    <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                                         {isLoading ? <Loader2 className="w-5 h-5 text-white animate-spin" /> : <ArrowRight className="w-5 h-5 text-white -rotate-45 group-hover:rotate-0 transition-transform" /> }
                                    </div>
                                </div>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ERROR DISPLAY */}
            <AnimatePresence>
                {error && (
                    <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden mt-4"
                    >
                        <div className="bg-red-900/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3 text-red-400 text-sm">
                            <AlertCircle className="w-4 h-4" />
                            {error}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>

        {/* RESULTS OVERLAY / EXPANSION */}
        <AnimatePresence>
            {(result || batchResults) && (
                <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-white/10 bg-[#080808]"
                >
                    {result && mode === 'single' && (
                        <div className="grid grid-cols-1 md:grid-cols-2">
                             {/* Sentiment Vibe */}
                             <div className="p-8 md:p-12 border-b md:border-b-0 md:border-r border-white/10 flex flex-col justify-center items-center text-center relative overflow-hidden">
                                <div className={cn("absolute inset-0 opacity-10 blur-3xl", 
                                    result.sentiment === 'positive' ? "bg-emerald-500" :
                                    result.sentiment === 'negative' ? "bg-rose-500" : "bg-amber-500"
                                )} />
                                
                                <span className="text-white/40 text-xs font-bold tracking-[0.3em] uppercase mb-4">Sentiment Detected</span>
                                <h3 className={cn("text-5xl md:text-6xl font-black uppercase tracking-tighter mb-6",
                                    result.sentiment === 'positive' ? "text-emerald-400" :
                                    result.sentiment === 'negative' ? "text-rose-400" : "text-amber-400"
                                )}>
                                    {result.sentiment}
                                </h3>
                                <div className={cn("px-4 py-2 rounded-full border text-xs font-medium uppercase tracking-widest", getSentimentBg(result.sentiment))}>
                                    {(result.confidence * 100).toFixed(2)}% Confidence
                                </div>
                             </div>

                             {/* Breakdown */}
                             <div className="p-8 md:p-12 space-y-8 bg-white/[0.01]">
                                <div className="flex items-center justify-between mb-2">
                                    <h4 className="text-white text-sm font-bold uppercase tracking-wider">Model Distribution</h4>
                                    <PieChart className="w-4 h-4 text-white/40" />
                                </div>
                                <div className="space-y-6">
                                    {result.details.map((item, idx) => (
                                        <div key={idx} className="space-y-2">
                                            <div className="flex justify-between text-xs text-white/60 uppercase font-mono">
                                                <span>{item.label}</span>
                                                <span>{(item.score * 100).toFixed(1)}%</span>
                                            </div>
                                            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                                                <motion.div 
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${item.score * 100}%` }}
                                                    transition={{ delay: 0.2 + (idx * 0.1), duration: 1 }}
                                                    className={cn("h-full", 
                                                        item.label === 'positive' ? 'bg-emerald-500' : 
                                                        item.label === 'negative' ? 'bg-rose-500' : 
                                                        'bg-amber-500'
                                                    )} 
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                             </div>
                        </div>
                    )}

                    {batchResults && (mode === 'batch' || mode === 'tiktok') && (
                        <div className="p-6 md:p-8">
                             <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                                <div className="bg-white/5 rounded-2xl p-4 text-center border border-white/5">
                                    <div className="text-3xl font-bold text-white mb-1">{batchResults.summary.total}</div>
                                    <div className="text-[10px] uppercase tracking-widest text-white/30">Total</div>
                                </div>
                                <div className="bg-emerald-500/10 rounded-2xl p-4 text-center border border-emerald-500/20">
                                    <div className="text-3xl font-bold text-emerald-400 mb-1">{batchResults.percentages.positive}%</div>
                                    <div className="text-[10px] uppercase tracking-widest text-emerald-500/50">Positive</div>
                                </div>
                                <div className="bg-rose-500/10 rounded-2xl p-4 text-center border border-rose-500/20">
                                    <div className="text-3xl font-bold text-rose-400 mb-1">{batchResults.percentages.negative}%</div>
                                    <div className="text-[10px] uppercase tracking-widest text-rose-500/50">Negative</div>
                                </div>
                                <div className="bg-amber-500/10 rounded-2xl p-4 text-center border border-amber-500/20">
                                    <div className="text-3xl font-bold text-amber-400 mb-1">{batchResults.percentages.neutral}%</div>
                                    <div className="text-[10px] uppercase tracking-widest text-amber-500/50">Neutral</div>
                                </div>
                             </div>

                             {/* Download CSV Button */}
                             <div className="flex justify-end mb-4">
                                <button
                                    onClick={() => {
                                        // Generate Excel data
                                        const data = batchResults.results.map((r, idx) => {
                                            const metadata = scrapedComments[idx] || uploadedCsvData[idx] || {};
                                            
                                            let timestamp = '';
                                            if (metadata.create_time) {
                                                if (typeof metadata.create_time === 'number') {
                                                    timestamp = new Date(metadata.create_time * 1000).toISOString();
                                                } else {
                                                    timestamp = metadata.create_time;
                                                }
                                            }
                                            
                                            return {
                                                'Comment': r.text || '',
                                                'Sentiment': r.sentiment,
                                                'Confidence': `${(r.confidence * 100).toFixed(1)}%`,
                                                'Username': metadata.author_username || '',
                                                'Nickname': metadata.author_nickname || '',
                                                'Likes': metadata.likes_count || 0,
                                                'Timestamp': timestamp
                                            };
                                        });
                                        
                                        // Create workbook and worksheet
                                        const ws = XLSX.utils.json_to_sheet(data);
                                        
                                        // Set column widths for better readability
                                        ws['!cols'] = [
                                            { wch: 60 },  // Comment
                                            { wch: 12 },  // Sentiment
                                            { wch: 12 },  // Confidence
                                            { wch: 20 },  // Username
                                            { wch: 20 },  // Nickname
                                            { wch: 8 },   // Likes
                                            { wch: 25 }   // Timestamp
                                        ];
                                        
                                        const wb = XLSX.utils.book_new();
                                        XLSX.utils.book_append_sheet(wb, ws, 'Sentiment Results');
                                        
                                        // Download file
                                        XLSX.writeFile(wb, `sentix_results_${new Date().toISOString().slice(0,10)}.xlsx`);
                                    }}
                                    className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 rounded-xl text-emerald-400 hover:text-emerald-300 text-sm transition-all"
                                >
                                    <Download className="w-4 h-4" />
                                    Download Excel
                                </button>
                             </div>

                             <div className="border border-white/10 rounded-2xl overflow-hidden bg-black/40">
                                <div className="max-h-[300px] overflow-y-auto" data-lenis-prevent>
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-white/5 text-white/40 sticky top-0">
                                            <tr>
                                                <th className="p-4 font-normal text-xs uppercase tracking-wider">Comment</th>
                                                <th className="p-4 font-normal text-xs uppercase tracking-wider w-32 text-center">Result</th>
                                                <th className="p-4 font-normal text-xs uppercase tracking-wider w-24 text-right">Conf</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/5 text-white/70">
                                            {batchResults.results.map((r, i) => (
                                                <tr key={i} className="hover:bg-white/[0.02]">
                                                    <td className="p-4 truncate max-w-xs">{r.text}</td>
                                                    <td className="p-4 text-center">
                                                        <span className={cn(
                                                            "px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                                                            r.sentiment === 'positive' ? "bg-emerald-500/20 text-emerald-400" :
                                                            r.sentiment === 'negative' ? "bg-rose-500/20 text-rose-400" : 
                                                            "bg-amber-500/20 text-amber-400"
                                                        )}>
                                                            {r.sentiment}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-right font-mono text-xs">{(r.confidence * 100).toFixed(0)}%</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                             </div>
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>

      </motion.div>
    </div>
  );
}


interface AnalysisResult {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number;
  details: { label: string; score: number }[];
}

interface BatchResult {
  text: string;
  sentiment: string;
  confidence: number;
  error?: string;
}

interface BatchSummary {
  total: number;
  positive: number;
  negative: number;
  neutral: number;
  error: number;
}

interface BatchResponse {
  results: BatchResult[];
  summary: BatchSummary;
  percentages: {
    positive: string;
    negative: string;
    neutral: string;
  };
}


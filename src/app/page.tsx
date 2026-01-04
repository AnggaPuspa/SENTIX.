"use client";

import { useRef, useLayoutEffect, useState, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowUpRight, ArrowDown, ExternalLink } from 'lucide-react';
import { ReactLenis } from '@studio-freight/react-lenis';
import SentimentDemo from '@/components/SentimentDemo';
import { ScrollTextReveal } from '@/components/ui/ScrollText';

// Register standard GSAP plugins
if (typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger, useGSAP);
}

// --- Components ---

// Smooth Reveal Text with Mask (GSAP Edition)
const RevealText = ({ children, delay = 0, className = "" }: { children: React.ReactNode, delay?: number, className?: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!textRef.current) return;
    
    gsap.fromTo(textRef.current, 
        { 
            yPercent: 100,
            skewY: 5 
        },
        { 
            yPercent: 0, 
            skewY: 0,
            duration: 1.2,
            ease: "power4.out",
            scrollTrigger: {
                trigger: containerRef.current,
                start: "top 85%", // Trigger when top of container hits 85% of viewport
                toggleActions: "play none none reverse"
            },
            delay: delay 
        }
    );
  }, { scope: containerRef });

  return (
    <div ref={containerRef} className={`overflow-hidden ${className}`}>
        <div ref={textRef} className="will-change-transform">
            {children}
        </div>
    </div>
  );
};

// Premium Parallax Card (GSAP Edition)
const ParallaxCard = ({ color, title, category, index, image }: { color: string, title: string, category: string, index: number, image?: string }) => {
    const cardRef = useRef(null);
    const imageRef = useRef(null);
    const contentRef = useRef(null);

    useGSAP(() => {
        // Parallax Effect for Image
        gsap.fromTo(imageRef.current,
            { yPercent: -15, scale: 1.1 },
            { 
                yPercent: 15,
                scale: 1, 
                scrollTrigger: {
                    trigger: cardRef.current,
                    start: "top bottom",
                    end: "bottom top",
                    scrub: true
                }
            }
        );

        // Entrance Animation
        gsap.fromTo(cardRef.current,
            { opacity: 0, y: 50 },
            { 
                opacity: 1, 
                y: 0, 
                duration: 1,
                ease: "power3.out",
                delay: index * 0.1,
                scrollTrigger: {
                    trigger: cardRef.current,
                    start: "top 90%"
                }
            }
        );

        // Hover Effect Handled via CSS Group
    }, { scope: cardRef });

    return (
        <div 
            ref={cardRef}
            className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-gray-900 cursor-pointer border border-white/5"
        >
            <div className="absolute inset-0 overflow-hidden">
                 {image && (
                    <img 
                        ref={imageRef}
                        src={image} 
                        alt={title}
                        className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-60 transition-opacity duration-700"
                    />
                 )}
                 <div 
                    className={`absolute inset-0 bg-gradient-to-br ${color} to-black opacity-60 group-hover:opacity-40 transition-opacity duration-700 ease-out`} 
                 />
            </div>
            
            {/* Content */}
            <div className="absolute inset-0 p-8 md:p-10 flex flex-col justify-between z-10">
                <div className="flex justify-between items-start">
                     <span className="text-xs font-mono text-white/50 border border-white/20 px-2 py-1 rounded-full backdrop-blur-md">0{index + 1}</span>
                     <div className="p-3 bg-white/10 rounded-full backdrop-blur-md opacity-0 group-hover:opacity-100 group-hover:scale-100 scale-50 transition-all duration-500 ease-[0.19, 1, 0.22, 1]">
                        <ArrowUpRight className="w-5 h-5 text-white" />
                     </div>
                </div>

                <div>
                    <div className="overflow-hidden">
                        <h4 className="text-3xl md:text-4xl font-bold mb-2 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[0.22, 1, 0.36, 1]">
                            {title}
                        </h4>
                    </div>
                    <div className="overflow-hidden">
                        <p className="text-gray-400 text-sm md:text-base translate-y-full group-hover:translate-y-0 transition-transform duration-500 delay-75 ease-[0.22, 1, 0.36, 1]">
                            {category}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Team Member Card (GSAP Edition)
const TeamCard = ({ name, role, image, index }: { name: string, role: string, image: string, index: number }) => {
    const cardRef = useRef(null);
    
    useGSAP(() => {
        gsap.fromTo(cardRef.current,
            { y: 100, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 1.2,
                ease: "power3.out",
                scrollTrigger: {
                    trigger: cardRef.current,
                    start: "top 90%"
                },
                delay: index * 0.1
            }
        );
    }, { scope: cardRef });

    return (
        <div ref={cardRef} className="group relative w-full aspect-[3/4] bg-neutral-900 rounded-xl overflow-hidden cursor-pointer border border-white/5">
            <div className="absolute inset-0 transition-all duration-700 ease-out">
                 <img 
                    src={image} 
                    alt={name}
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-100 scale-100 group-hover:scale-110 transition-all duration-700"
                />
            </div>
            
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-90" />
            
            {/* Content */}
            <div className="absolute inset-0 p-6 flex flex-col justify-end">
                <div className="overflow-hidden mb-1">
                    <p className="text-emerald-400 font-mono text-xs tracking-widest uppercase translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out">
                        {role}
                    </p>
                </div>
                <div className="overflow-hidden">
                    <h3 className="text-2xl md:text-3xl font-bold text-white uppercase tracking-tighter translate-y-full group-hover:translate-y-0 transition-transform duration-500 delay-75 ease-out">
                        {name}
                    </h3>
                </div>
            </div>

            {/* Floating Number */}
            <span className="absolute top-4 right-4 font-mono text-xs text-white/20 border border-white/10 px-2 py-1 rounded-full backdrop-blur-md">
                0{index + 1}
            </span>
            
            <div className="absolute top-4 left-4 p-2 bg-white/10 backdrop-blur-md rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <ArrowUpRight className="w-4 h-4 text-white" />
            </div>
        </div>
    );
};

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const techRef = useRef<HTMLDivElement>(null);
  const demoRef = useRef<HTMLDivElement>(null);
  const demoCardRef = useRef<HTMLDivElement>(null);
  const teamRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const [hoveredService, setHoveredService] = useState<number | null>(null);

  // Refresh ScrollTrigger on mount to handle layout shifts
  useEffect(() => {
    const timer = setTimeout(() => {
        ScrollTrigger.refresh();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // GSAP Timeline for Hero & Page
  useGSAP(() => {
    // Nav Animation
    gsap.from("nav", {
        y: -100,
        opacity: 0,
        duration: 1,
        ease: "power4.out"
    });

    if (heroRef.current) {
        // Hero Parallax Scrub
        gsap.to(heroRef.current, {
            y: 200,
            opacity: 0,
            scale: 0.9,
            scrollTrigger: {
                trigger: containerRef.current,
                start: "top top",
                end: "1000px top",
                scrub: true
            }
        });
    }

    // Technology Header Parallax (Left to Right)
    if (techRef.current) {
        gsap.fromTo(techRef.current, 
            { xPercent: -10 },
            { 
                xPercent: 10,
                scrollTrigger: {
                    trigger: techRef.current,
                    start: "top bottom",
                    end: "bottom top",
                    scrub: 1
                }
            }
        );
    }

    // Demo Section Animations (Explosive Transition)
    if (demoRef.current && demoCardRef.current) {
        // Timeline that pins the transition to a specific scroll window
        const tl = gsap.timeline({
            scrollTrigger: {
                trigger: demoRef.current,
                start: "top 75%", // Starts earlier
                end: "+=500", // Completes FAST over 500px of scroll
                scrub: 1, // Responsive but smooth
            }
        });

        // 1. Title Shrinks but STAYS VISIBLE as a ghost header
        tl.to(demoRef.current, {
            scale: 0.6,
            opacity: 0.1, // Stays visible!
            y: -150, // Moves up to be a background header
            filter: "blur(5px)", // Subtle depth effect
            ease: "power2.inOut"
        }, 0); // Start at time 0

        // 2. Card Explodes Upwards & Grows
        // Using fromTo on the timeline to sync perfectly
        tl.fromTo(demoCardRef.current, 
            { 
                scale: 0.6,
                yPercent: 50, // Pushed way down
                opacity: 0,
                filter: "blur(10px)"
            },
            { 
                scale: 1,
                yPercent: 0, // Moves to natural position
                opacity: 1,
                filter: "blur(0px)",
                ease: "power2.out"
            }, 
            0 // Start at time 0 (Sync with Title)
        );
    }

    // Animate List Entrance with Stagger (Batch)
    ScrollTrigger.batch(".feature-item", {
        start: "top 85%",
        onEnter: (batch) => {
            gsap.to(batch, {
                opacity: 1,
                x: 0,
                stagger: 0.15,
                duration: 0.8,
                ease: "power3.out",
                overwrite: true
            });
        },
        once: true
    });

    // Footer Parallax Text (Horizontal Scroll)
    if (footerRef.current) {
        const title = footerRef.current.querySelector("h1");
        if (title) {
            // Animate from 0 to -25% (move left) as user scrolls down
            gsap.fromTo(title, 
                { xPercent: 10 }, 
                { 
                    xPercent: -25,
                    opacity: 1,
                    ease: "none",
                    scrollTrigger: {
                        trigger: footerRef.current,
                        start: "top bottom",
                        end: "bottom bottom",
                        scrub: 1.5 // Smooth weighted scrub
                    }
                }
            );
        }
    }

  }, { scope: containerRef });

  return (
    <ReactLenis root options={{ lerp: 0.08, duration: 1.5, smoothWheel: true }}>
    <main ref={containerRef} className="bg-black text-white min-h-screen selection:bg-purple-500 selection:text-white overflow-x-hidden antialiased">
      
      {/* Navigation */}
      <nav 
        className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center px-6 md:px-12 py-6 mix-blend-difference"
      >
        <div className="text-xl font-bold tracking-tighter text-white">SENTIX<span className="text-purple-500">.</span></div>
        <div className="hidden md:flex gap-8 text-sm font-medium tracking-wide text-white/80">
          <a href="#features" className="hover:text-white transition-colors duration-300">FEATURES</a>
          <a href="#tech" className="hover:text-white transition-colors duration-300">TECHNOLOGY</a>
          <a href="#demo" className="hover:text-white transition-colors duration-300">DEMO</a>
          <a href="#about" className="hover:text-white transition-colors duration-300">ABOUT</a>
        </div>
        <div className="hidden md:flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
          <span className="text-xs font-medium text-white/60">SYSTEM ONLINE</span>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="h-screen flex flex-col justify-center px-6 md:px-12 relative overflow-hidden">
        {/* Ambient Backlight */}
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-900/10 rounded-full blur-[100px] pointer-events-none" />
        
        <div 
            ref={heroRef}
            className="space-y-2 max-w-[90vw] z-10 select-none cursor-default origin-top will-change-transform"
        >
          <RevealText delay={0.1}>
            <h1 className="text-7xl md:text-[8vw] font-bold leading-[0.9] tracking-tighter">
              SENTIX<span className="text-purple-600">.</span>
            </h1>
          </RevealText>
          <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-6">
            <RevealText delay={0.2}>
                <h1 className="text-7xl md:text-[8vw] font-bold leading-[0.9] tracking-tighter text-gray-500/50">
                DEEP
                </h1>
            </RevealText>
            <RevealText delay={0.3}>
                <h1 className="text-7xl md:text-[8vw] font-bold leading-[0.9] tracking-tighter text-gray-500/50">
                LEARNING
                </h1>
            </RevealText>
          </div>
          <RevealText delay={0.4}>
            <h1 className="text-7xl md:text-[8vw] font-bold leading-[0.9] tracking-tighter text-white">
               SENTIMENT.
            </h1>
          </RevealText>
        </div>

        <div className="absolute bottom-12 left-6 md:left-12 max-w-md animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-1000 fill-mode-forwards opacity-0" style={{ animationDelay: '1.5s' }}>
            <div className="h-px w-12 bg-white/20 mb-6" />
            <p className="text-lg md:text-xl text-gray-400 font-light leading-relaxed">
                Analisis sentimen TikTok berbasis <span className="text-white">IndoBERT</span>. <br/>
                Mendeteksi 8,000+ k dataset dengan akurasi 86%.
            </p>
        </div>

        <div className="absolute bottom-12 right-6 md:right-12 flex flex-col items-center gap-4 animate-in fade-in duration-1000 delay-[2000ms] fill-mode-forwards opacity-0">
             <span className="text-[10px] uppercase tracking-widest text-white/40 rotate-90 origin-right translate-x-2">Scroll Down</span>
             <ArrowDown className="w-5 h-5 text-white/60 animate-bounce" />
        </div>
      </section>

      {/* Features Section - Interactive List */}
      <section id="features" className="py-32 px-6 md:px-12 border-t border-white/5 relative z-10 bg-black">
        <div className="flex flex-col md:flex-row gap-12 md:gap-32">
          {/* Sticky Header */}
          <div className="md:w-1/4 sticky top-32 h-fit">
            <div className="overflow-hidden">
                <RevealText>
                    <div className="flex items-center gap-2 mb-6">
                        <span className="w-2 h-2 bg-purple-500 rounded-full" />
                        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500">Fitur Utama</h2>
                    </div>
                </RevealText>
            </div>
            <ScrollTextReveal className="text-3xl md:text-4xl font-light leading-tight text-white/90" step={0.05}>
                Implementasi analisis sentimen berbasis deep learning.
            </ScrollTextReveal>
          </div>
          
          {/* Interactive List */}
          <div className="md:w-3/4 flex flex-col" onMouseLeave={() => setHoveredService(null)}>
            {[
              { title: "Single Text Analysis", desc: "Analisis sentimen satu komentar secara instan dengan model IndoBERT.", tag: "Instant" },
              { title: "Batch CSV Processing", desc: "Upload ribuan data CSV sekaligus, diproses dalam hitungan menit.", tag: "Big Data" },
              { title: "TikTok URL Scraping", desc: "Scrape komentar langsung dari URL video TikTok dengan real-time logs.", tag: "Scraper" },
              { title: "Excel Export", desc: "Download hasil analisis lengkap dengan metadata dalam format .xlsx", tag: "Export" }
            ].map((feature, index) => (
              <div 
                key={index}
                onMouseEnter={() => setHoveredService(index)}
                className="feature-item relative group border-b border-white/10 py-10 md:py-16 transition-all duration-500 cursor-pointer"
              >
                  <div 
                    className="flex flex-col md:flex-row md:items-baseline justify-between gap-6 transition-opacity duration-300"
                    style={{ opacity: hoveredService !== null && hoveredService !== index ? 0.3 : 1 }}
                  >
                      <div className="flex items-baseline gap-6 md:gap-12">
                        <span className="text-sm font-mono text-gray-600 group-hover:text-purple-500 transition-colors duration-300">0{index + 1}</span>
                        <div>
                            <h4 className="text-3xl md:text-5xl font-light group-hover:translate-x-2 transition-transform duration-500 tracking-tight text-white">
                                {feature.title}
                            </h4>
                            <div className="h-0 overflow-hidden group-hover:h-auto group-hover:pt-4 transition-all duration-500">
                                <p className="text-gray-400 text-lg font-light max-w-lg">{feature.desc}</p>
                            </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                         <span className="text-xs border border-white/10 px-3 py-1 rounded-full text-gray-500 group-hover:text-white group-hover:border-white/30 transition-colors">
                            {feature.tag}
                         </span>
                         <ArrowUpRight className="w-8 h-8 md:w-10 md:h-10 text-white/0 group-hover:text-white -translate-x-4 group-hover:translate-x-0 transition-all duration-500" />
                      </div>
                  </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Section */}
      <section id="tech" className="py-32 px-6 md:px-12 bg-white/[0.02]">
         <div className="flex flex-col md:flex-row md:items-end justify-between mb-24 gap-8">
            <div ref={techRef} className="max-w-3xl">
              <RevealText>
                  <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500 mb-6 flex items-center gap-2">
                     <span className="w-4 h-[1px] bg-gray-500"></span> Tech Stack
                  </h2>
              </RevealText>
              <div className="mt-2">
                <RevealText delay={0.2}>
                    <h2 className="text-5xl md:text-7xl font-bold tracking-tighter text-white leading-[1.1]">
                        Teknologi
                    </h2>
                </RevealText>
                <RevealText delay={0.35}>
                    <h2 className="text-5xl md:text-7xl font-bold tracking-tighter text-white leading-[1.1]">
                        & Ekosistem
                    </h2>
                </RevealText>
              </div>
            </div>
            
            <a 
                href="https://huggingface.co/docs" target="_blank"
                className="group flex items-center gap-3 px-8 py-4 border border-white/20 rounded-full hover:bg-white hover:text-black transition-all duration-300 backdrop-blur-sm hover:scale-105 active:scale-95"
            >
              <span>DOKUMENTASI</span>
              <ExternalLink className="w-4 h-4 group-hover:rotate-45 transition-transform" />
            </a>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
            {[
              { title: "IndoBERT Fine-tuned", category: "Model deep learning berbasis BERT untuk Bahasa Indonesia, di-training dengan 8000+ komentar TikTok.", color: "from-purple-900", image: "/tech-indobert.png" },
              { title: "Next.js + TailwindCSS", category: "Frontend React modern dengan styling utility-first dan animasi Framer Motion.", color: "from-blue-900", image: "/tech-nextjs.png" },
              { title: "Python Flask + TikTokApi", category: "Local server untuk scraping komentar TikTok dengan real-time SSE streaming.", color: "from-amber-900", image: "/tech-python.png" },
              { title: "Hugging Face Gradio", category: "API deployment untuk model ML dengan endpoint predict yang scalable.", color: "from-emerald-900", image: "/tech-huggingface.png" }
            ].map((work, idx) => (
               <ParallaxCard key={idx} {...work} index={idx} />
            ))}
         </div>
      </section>

      {/* Demo Section */}
      <section id="demo" className="py-24 md:py-40 px-6 md:px-12 border-t border-white/10 relative overflow-hidden">
        {/* Modern Aurora Background */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vw] h-[80vw] bg-gradient-to-tr from-purple-800 to-blue-800 rounded-full blur-[150px] animate-pulse duration-[8s]" />
        </div>
        
        {/* Unified Container */}
        <div className="relative z-10 flex flex-col items-center w-full max-w-[95vw] mx-auto">
          
          {/* Header Part */}
          <div ref={demoRef} className="w-full flex flex-col items-center z-10 origin-bottom">
             {/* Massive Typographic Title */}
            <div className="w-full px-4 relative">
                <RevealText delay={0.1} className="flex justify-center w-full">
                   <h2 className="flex flex-wrap justify-center items-end gap-x-4 md:gap-x-8 text-6xl md:text-8xl lg:text-[9rem] leading-none tracking-tighter">
                       <span className="font-light text-white/30 hover:text-white/40 transition-colors duration-700">
                            COBA
                       </span>
                       <span className="font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-white/50 relative z-10">
                            SENTIX<span className="text-purple-500">.</span>
                       </span>
                   </h2>
                </RevealText>
                
                {/* Decorative & Metadata */}
                <div className="absolute top-1/2 left-0 -translate-y-1/2 hidden xl:block">
                     <div className="flex flex-col gap-2">
                        <div className="w-2 h-2 rounded-full bg-white/20" />
                        <div className="w-2 h-2 rounded-full bg-white/10" />
                        <div className="w-2 h-2 rounded-full bg-white/5" />
                    </div>
                </div>
            </div>

            {/* Tech Metadata Description */}
            <div className="mt-2 animate-in fade-in slide-in-from-bottom-4 duration-1000 delay-500 fill-mode-forwards opacity-0 w-full max-w-4xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-4 border-b border-white/5">
                    <div className="text-center md:text-right">
                        <p className="text-[10px] uppercase tracking-widest text-white/30 mb-1">Model Architecture</p>
                        <p className="text-sm font-mono text-white/70">IndoBERT Large Cased</p>
                    </div>
                    <div className="text-center flex items-center justify-center">
                        <div className="w-px h-8 bg-white/10 mx-6 hidden md:block" />
                         <p className="text-gray-400 max-w-xs text-sm font-light leading-relaxed">
                            Enterprise Grade Analysis
                        </p>
                        <div className="w-px h-8 bg-white/10 mx-6 hidden md:block" />
                    </div>
                    <div className="text-center md:text-left">
                        <p className="text-[10px] uppercase tracking-widest text-white/30 mb-1">Latency</p>
                        <p className="text-sm font-mono text-emerald-400">~85ms / req</p>
                    </div>
                </div>
            </div>
          </div>

          {/* Card Part */}
          <div ref={demoCardRef} className="w-full relative z-20 -mt-12 md:mt-1">
             <SentimentDemo />
          </div>

        </div>
      </section>

      {/* Team Section */}
      <section ref={teamRef} className="py-24 md:py-32 px-6 md:px-12 bg-black relative border-t border-white/5 z-20">
         <div className="max-w-[95vw] mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-end mb-20 gap-8">
                <RevealText>
                    <h2 className="text-6xl md:text-8xl font-black tracking-tighter text-white">
                        THE <span className="text-white/30">CREATORS.</span>
                    </h2>
                </RevealText>
                <div className="md:max-w-md">
                    <p className="text-gray-400 text-sm md:text-base leading-relaxed text-right md:text-left">
                        Fokus pada riset dan implementasi Deep Learning untuk analisis teks Bahasa Indonesia yang lebih cerdas.
                    </p>
                </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <TeamCard 
                    name="Angga Puspa" 
                    role="Software Engineer" 
                    image="/angga.JPG"
                    index={0}
                />
                <TeamCard 
                    name="Tude" 
                    role="Data Analyst" 
                    image="/tude.jpg"
                    index={1}
                />
                <TeamCard 
                    name="Parta" 
                    role="Data Analyst" 
                    image="/parta.jpg"
                    index={2}
                />
            </div>
         </div>
      </section>

      {/* Footer */}
      <footer ref={footerRef} id="about" className="pb-12 pt-32 px-6 md:px-12 border-t border-white/10 bg-black z-20 relative overflow-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start gap-12 mb-32 relative z-10">
          <div className="space-y-8 max-w-2xl">
             <h2 className="text-6xl md:text-9xl font-bold tracking-tighter leading-[0.8]">
                <span className="block text-white/20">PROJECT.</span>
                <span className="block mt-2">AI TUGAS.</span>
             </h2>
             <div className="inline-block hover:translate-x-4 transition-transform duration-300">
                <a 
                    href="https://huggingface.co/AnggaPuspa/aiboss" 
                    target="_blank"
                    className="text-2xl md:text-4xl text-purple-400 hover:text-white transition-colors flex items-center gap-4"
                >
                    Visit Model on Hugging Face <ArrowUpRight className="w-8 h-8" />
                </a>
             </div>
          </div>
          
          <div className="grid grid-cols-2 gap-16 md:gap-32 text-sm text-gray-400">
            <div className="space-y-6">
              <h4 className="text-white font-bold uppercase tracking-widest text-xs">Resources</h4>
              <ul className="space-y-4">
                {['Hugging Face', 'IndoBERT Paper', 'TikTok API', 'Gradio Docs'].map((item) => (
                    <li key={item}><a href="#" className="hover:text-purple-400 transition-colors duration-300 block hover:translate-x-2 transform">{item}</a></li>
                ))}
              </ul>
            </div>
            <div className="space-y-6">
              <h4 className="text-white font-bold uppercase tracking-widest text-xs">Menu</h4>
              <ul className="space-y-4">
                {['Home', 'Features', 'Technology', 'Demo'].map((item) => (
                    <li key={item}><a href={`#${item.toLowerCase()}`} className="hover:text-purple-400 transition-colors duration-300 block hover:translate-x-2 transform">{item}</a></li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row items-end justify-between border-t border-white/10 pt-12 relative z-10">
            <div className="flex flex-col gap-1">
                 <span className="text-xs text-gray-600 uppercase tracking-widest">&copy; 2026 SENTIX TEAM. All Rights Reserved.</span>
                 <span className="text-xs text-gray-600 uppercase tracking-widest">Tugas Mata Kuliah Kecerdasan Buatan</span>
            </div>
            <div className="mt-8 md:mt-0">
                <span className="text-lg font-bold">SENTIX v1.0</span>
            </div>
        </div>

        {/* Big Footer Logo */}
        <h1 className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[20vw] font-bold leading-none text-white/[0.03] select-none pointer-events-none whitespace-nowrap">
            SENTIX AI
        </h1>
      </footer>
    </main>
    </ReactLenis>
  );
}

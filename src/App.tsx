import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, BookOpen, Volume2, ChevronLeft, ChevronRight, Wand2, Loader2, Image as ImageIcon, MessageCircle, X, Send } from 'lucide-react';
import { geminiService, type Story } from './lib/gemini';
import { cn } from './lib/utils';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [story, setStory] = useState<Story | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [loadingStatus, setLoadingStatus] = useState('');

  // API Key state
  const [hasApiKey, setHasApiKey] = useState(true);

  useEffect(() => {
    const checkApiKey = async () => {
      if ((window as any).aistudio?.hasSelectedApiKey) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      }
    };
    checkApiKey();
  }, []);

  const handleSelectKey = async () => {
    if ((window as any).aistudio?.openSelectKey) {
      await (window as any).aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };

  // Chatbot state
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model', text: string }[]>([
    { role: 'model', text: "Hi! I'm Sparky, your Story Guide. Need help coming up with a magical story idea?" }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isChatLoading) return;

    const userMessage = chatInput.trim();
    setChatMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const chat = ai.chats.create({
        model: "gemini-3.1-flash-lite-preview",
        config: {
          systemInstruction: "You are Sparky, a friendly and magical story guide for kids. Your job is to help them come up with creative story ideas, answer questions about their stories, and be encouraging. Keep your responses short, simple, and full of wonder. Use emojis! 🧚✨"
        },
        history: chatMessages.map(m => ({ role: m.role, parts: [{ text: m.text }] }))
      });

      const result = await chat.sendMessage({ message: userMessage });
      setChatMessages(prev => [...prev, { role: 'model', text: result.text || "I'm a bit lost in the magic clouds! Can you say that again?" }]);
    } catch (error) {
      console.error('Chat error:', error);
      setChatMessages(prev => [...prev, { role: 'model', text: "Oops! My magic wand is a bit dusty. Try again in a moment!" }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const generateNewStory = async () => {
    if (!prompt.trim()) return;
    
    setIsGenerating(true);
    setStory(null);
    setCurrentPageIndex(0);
    setLoadingStatus('Writing your magical story...');

    try {
      const newStory = await geminiService.generateStory(prompt);
      setStory(newStory);
      
      // Generate first page image and audio immediately
      await generatePageAssets(newStory, 0);
    } catch (error) {
      console.error('Error generating story:', error);
      alert('Oh no! The magic failed. Let\'s try again!');
    } finally {
      setIsGenerating(false);
      setLoadingStatus('');
    }
  };

  const generatePageAssets = async (currentStory: Story, index: number) => {
    if (!currentStory.pages[index]) return;
    
    const page = currentStory.pages[index];
    if (page.imageUrl && page.audioBase64) return; // Already generated

    setLoadingStatus(`Creating magic for page ${index + 1}...`);
    
    try {
      const [imageUrl, audioBase64] = await Promise.all([
        geminiService.generateImage(page.text, currentStory.title, imageSize),
        geminiService.generateSpeech(page.text)
      ]);

      const updatedPages = [...currentStory.pages];
      updatedPages[index] = { ...page, imageUrl, audioBase64 };
      setStory({ ...currentStory, pages: updatedPages });
    } catch (error) {
      console.error('Error generating assets:', error);
    } finally {
      setLoadingStatus('');
    }
  };

  const handleNextPage = async () => {
    if (!story || currentPageIndex >= story.pages.length - 1) return;
    const nextIndex = currentPageIndex + 1;
    setCurrentPageIndex(nextIndex);
    await generatePageAssets(story, nextIndex);
  };

  const handlePrevPage = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(currentPageIndex - 1);
    }
  };

  const playAudio = (base64?: string) => {
    if (!base64) return;
    
    // Convert base64 to binary
    const binaryString = window.atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    
    // Create blob and play
    const blob = new Blob([bytes], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.play();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-secondary/20 via-white to-brand-primary/20 p-4 md:p-8">
      <header className="max-w-4xl mx-auto text-center mb-12">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="inline-block mb-4"
        >
          <div className="bg-brand-primary p-4 rounded-3xl shadow-lg animate-float">
            <BookOpen className="w-12 h-12 text-white" />
          </div>
        </motion.div>
        <h1 className="text-5xl md:text-6xl font-display text-brand-primary mb-2 drop-shadow-sm">
          Magic Storybook
        </h1>
        <p className="text-xl text-slate-600 font-medium">
          Where your imagination comes to life!
        </p>
      </header>

      <main className="max-w-5xl mx-auto">
        {!hasApiKey ? (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="magic-card p-8 md:p-12 max-w-2xl mx-auto text-center"
          >
            <div className="bg-brand-accent/20 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Wand2 className="w-10 h-10 text-brand-primary" />
            </div>
            <h2 className="text-3xl font-display text-slate-800 mb-4">
              Unlock the Magic!
            </h2>
            <p className="text-slate-600 mb-8 text-lg">
              To generate high-quality images and stories, you need to select your Gemini API key first.
            </p>
            <button
              onClick={handleSelectKey}
              className="magic-button bg-brand-primary w-full text-xl py-4"
            >
              Select API Key
            </button>
            <p className="mt-4 text-sm text-slate-400">
              Don't have one? Check the <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="underline">billing docs</a>.
            </p>
          </motion.div>
        ) : !story && !isGenerating ? (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="magic-card p-8 md:p-12 max-w-2xl mx-auto"
          >
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2 text-slate-800">
              <Sparkles className="text-brand-accent" />
              What should our story be about?
            </h2>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Example: A brave little squirrel who finds a flying acorn..."
              className="magic-input h-32 mb-6 resize-none"
            />
            
            <div className="flex flex-wrap items-center gap-4 mb-8">
              <span className="font-bold text-slate-700">Image Quality:</span>
              {(['1K', '2K', '4K'] as const).map((size) => (
                <button
                  key={size}
                  onClick={() => setImageSize(size)}
                  className={cn(
                    "px-4 py-2 rounded-xl font-bold transition-all",
                    imageSize === size 
                      ? "bg-brand-secondary text-white shadow-md" 
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  )}
                >
                  {size}
                </button>
              ))}
            </div>

            <button
              onClick={generateNewStory}
              disabled={!prompt.trim() || isGenerating}
              className="magic-button bg-brand-primary w-full text-xl flex items-center justify-center gap-3 py-4"
            >
              <Wand2 />
              Create My Story!
            </button>
          </motion.div>
        ) : (
          <div className="space-y-8">
            {isGenerating || (story && !story.pages[currentPageIndex]?.imageUrl) ? (
              <div className="magic-card p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
                <Loader2 className="w-16 h-16 text-brand-secondary animate-spin mb-6" />
                <h2 className="text-3xl font-display text-brand-secondary animate-pulse">
                  {loadingStatus || 'Mixing the magic...'}
                </h2>
              </div>
            ) : story && (
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <motion.div 
                  key={`img-${currentPageIndex}`}
                  initial={{ x: -50, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  className="magic-card aspect-square relative group"
                >
                  {story.pages[currentPageIndex].imageUrl ? (
                    <img 
                      src={story.pages[currentPageIndex].imageUrl} 
                      alt="Story illustration"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                      <ImageIcon className="w-12 h-12 text-slate-300 animate-pulse" />
                    </div>
                  )}
                  <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-sm font-bold shadow-sm">
                    Page {currentPageIndex + 1} of {story.pages.length}
                  </div>
                </motion.div>

                <motion.div 
                  key={`text-${currentPageIndex}`}
                  initial={{ x: 50, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  className="space-y-6"
                >
                  <div className="magic-card p-8 md:p-10 bg-white/80 backdrop-blur border-brand-secondary/20">
                    <h3 className="text-brand-primary font-display text-2xl mb-4">
                      {story.title}
                    </h3>
                    <p className="text-2xl md:text-3xl leading-relaxed text-slate-800 font-medium">
                      {story.pages[currentPageIndex].text}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => playAudio(story.pages[currentPageIndex].audioBase64)}
                      disabled={!story.pages[currentPageIndex].audioBase64}
                      className="magic-button bg-brand-secondary flex items-center gap-2 flex-1 justify-center"
                    >
                      <Volume2 />
                      Read Aloud
                    </button>
                    
                    <button
                      onClick={() => {
                        setStory(null);
                        setPrompt('');
                      }}
                      className="magic-button bg-slate-200 text-slate-600"
                    >
                      New Story
                    </button>
                  </div>

                  <div className="flex justify-between items-center pt-4">
                    <button
                      onClick={handlePrevPage}
                      disabled={currentPageIndex === 0}
                      className="p-4 rounded-full bg-white shadow-md disabled:opacity-30 text-brand-primary hover:bg-brand-primary hover:text-white transition-all"
                    >
                      <ChevronLeft className="w-8 h-8" />
                    </button>
                    
                    <div className="flex gap-2">
                      {story.pages.map((_, i) => (
                        <div 
                          key={i}
                          className={cn(
                            "w-3 h-3 rounded-full transition-all",
                            i === currentPageIndex ? "bg-brand-primary w-8" : "bg-slate-300"
                          )}
                        />
                      ))}
                    </div>

                    <button
                      onClick={handleNextPage}
                      disabled={currentPageIndex === story.pages.length - 1}
                      className="p-4 rounded-full bg-white shadow-md disabled:opacity-30 text-brand-primary hover:bg-brand-primary hover:text-white transition-all"
                    >
                      <ChevronRight className="w-8 h-8" />
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="mt-16 text-center text-slate-400 font-medium pb-8">
        Made with magic and Gemini AI
      </footer>

      {/* Chatbot UI */}
      <div className="fixed bottom-6 right-6 z-50">
        <AnimatePresence>
          {isChatOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="magic-card w-[350px] h-[500px] mb-4 flex flex-col shadow-2xl border-brand-secondary/30"
            >
              <div className="bg-brand-secondary p-4 flex items-center justify-between text-white">
                <div className="flex items-center gap-2 font-bold">
                  <Sparkles className="w-5 h-5" />
                  Sparky the Story Guide
                </div>
                <button onClick={() => setIsChatOpen(false)} className="hover:bg-white/20 p-1 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "max-w-[85%] p-3 rounded-2xl text-sm font-medium shadow-sm",
                      msg.role === 'user'
                        ? "bg-brand-primary text-white ml-auto rounded-tr-none"
                        : "bg-white text-slate-700 mr-auto rounded-tl-none border border-slate-100"
                    )}
                  >
                    {msg.text}
                  </div>
                ))}
                {isChatLoading && (
                  <div className="bg-white text-slate-400 mr-auto p-3 rounded-2xl rounded-tl-none border border-slate-100 flex gap-1">
                    <span className="animate-bounce">.</span>
                    <span className="animate-bounce [animation-delay:0.2s]">.</span>
                    <span className="animate-bounce [animation-delay:0.4s]">.</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="p-4 bg-white border-t border-slate-100 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Ask Sparky for an idea..."
                  className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 ring-brand-secondary/30"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={isChatLoading || !chatInput.trim()}
                  className="bg-brand-secondary text-white p-2 rounded-xl disabled:opacity-50"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setIsChatOpen(!isChatOpen)}
          className={cn(
            "w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 hover:scale-110 active:scale-95",
            isChatOpen ? "bg-slate-200 text-slate-600" : "bg-brand-secondary text-white"
          )}
        >
          {isChatOpen ? <X className="w-8 h-8" /> : <MessageCircle className="w-8 h-8" />}
        </button>
      </div>
    </div>
  );
}

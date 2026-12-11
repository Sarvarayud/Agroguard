import { useState } from 'react';
import { MessageSquare, Mic, Send, X, Sparkles, Volume2 } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { speakText } from '../utils/speak';

const QUICK_PROMPTS = [
  'Crop disease advice',
  'Today weather & alerts',
  'Best mandi market prices',
  'Government schemes for farmers',
];

export default function AiAssistant() {
  const { language, t } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am AgroGuard AI. Ask me about crop diseases, yield forecasts, weather, market prices, or government schemes.',
    },
  ]);

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setSending(true);
    try {
      const { data } = await api.post('/api/assistant/chat', { message: query, language });
      setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Unable to reach assistant right now. Check your connection.' },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Voice input is supported in Chrome/Edge mobile & desktop browsers. Please type your question below.' },
      ]);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === 'hi' ? 'hi-IN' : language === 'ta' ? 'ta-IN' : language === 'te' ? 'te-IN' : language === 'kn' ? 'kn-IN' : 'en-IN';
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) sendMessage(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.start();
  };

  return (
    <div className="no-print fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6">
      {open ? (
        <div className="w-[calc(100vw-2rem)] max-w-sm rounded-[24px] border border-gray-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#2E7D32] to-[#4CAF50] px-4 py-3.5 text-white">
            <div className="flex items-center gap-2 font-bold">
              <Sparkles size={18} /> AgroGuard AI Assistant
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close assistant" className="rounded-lg p-1 hover:bg-white/15">
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-8 bg-[#2E7D32] text-white'
                    : 'mr-6 bg-gray-100 text-gray-800'
                }`}
              >
                <p>{m.text}</p>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => speakText(m.text, language)}
                    title="Read aloud"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#2E7D32] hover:underline"
                  >
                    <Volume2 size={12} /> Listen
                  </button>
                )}
              </div>
            ))}
            {sending && <p className="text-xs text-gray-400">Thinking...</p>}
          </div>

          <div className="flex flex-wrap gap-1.5 px-3 pb-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:border-[#4CAF50] hover:text-[#2E7D32]"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-gray-100 p-3"
          >
            <button
              type="button"
              onClick={handleVoice}
              title="Voice input"
              className={`rounded-xl p-2.5 transition-colors ${
                listening ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-[#2E7D32]'
              }`}
            >
              <Mic size={18} />
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('askAssistant')}
              className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#4CAF50]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-xl bg-[#2E7D32] p-2.5 text-white hover:bg-[#4CAF50] disabled:opacity-50"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open AI Chat Assistant"
          className="flex items-center gap-2 rounded-full bg-gradient-to-r from-[#2E7D32] to-[#4CAF50] px-4 py-3.5 text-white font-bold shadow-xl shadow-green-900/25 hover:scale-105 transition-transform"
        >
          <MessageSquare size={20} />
          <span className="hidden sm:inline text-sm">AI Assistant</span>
        </button>
      )}
    </div>
  );
}

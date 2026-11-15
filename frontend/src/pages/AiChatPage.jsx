import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Sparkles, 
  Bot, 
  User, 
  HelpCircle, 
  Lightbulb, 
  Clock, 
  Database,
  ArrowRight,
  PlusCircle,
  Trash2
} from 'lucide-react';
import { chatApi } from '../services/api';

export default function AiChatPage({ activeDataset }) {
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [followups, setFollowups] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);

  const starterQuestions = [
    "What is my total revenue?",
    "Which product generated the highest revenue?",
    "Compare it with the second-highest product.",
    "Show me category sales performance.",
  ];

  useEffect(() => {
    if (activeDataset?.id) {
      setConversationId(null);
      loadHistory(activeDataset.id);
    }
  }, [activeDataset?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const loadHistory = async (datasetId, convId = null) => {
    try {
      const history = await chatApi.getHistory(datasetId, convId);
      if (history.length > 0) {
        setMessages(history);
        setConversationId(history[history.length - 1].conversation_id || convId);
      } else {
        // Default welcoming message
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: `Hello! I am your **RetailIQ AI Analyst**. I have analyzed **${activeDataset.filename}** (${activeDataset.row_count} transactions). Ask me anything about revenue, top products, categories, or trends!`,
            sources: ['kpis', 'schema'],
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  };

  const handleNewChat = async () => {
    if (!activeDataset?.id) return;
    try {
      const res = await chatApi.startNewConversation(activeDataset.id);
      setConversationId(res.conversation_id);
      setFollowups([]);
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          content: `Started a fresh conversation session for **${activeDataset.filename}**. Previous context has been reset. What would you like to analyze?`,
          sources: ['new_session'],
          created_at: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      console.error('Failed to start new chat:', err);
    }
  };

  const handleClearHistory = async () => {
    if (!activeDataset?.id) return;
    if (!window.confirm(`Are you sure you want to clear chat history for "${activeDataset.filename}"?`)) return;
    try {
      await chatApi.clearHistory(activeDataset.id, conversationId);
      handleNewChat();
    } catch (err) {
      console.error('Failed to clear history:', err);
    }
  };

  const handleSend = async (queryText) => {
    const textToSend = queryText || inputQuery;
    if (!textToSend.trim() || !activeDataset?.id || loading) return;

    const userMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: textToSend,
      sources: [],
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputQuery('');
    setLoading(true);

    try {
      const response = await chatApi.ask(activeDataset.id, textToSend, conversationId);
      if (response.conversation_id) {
        setConversationId(response.conversation_id);
      }
      const assistantMessage = {
        id: `resp-${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        sources: response.sources || [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setFollowups(response.suggested_followups || []);
    } catch (err) {
      const errorMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: `⚠️ Failed to retrieve analysis: ${err.response?.data?.detail || err.message}`,
        sources: [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  if (!activeDataset) {
    return (
      <div className="text-center py-20 px-4">
        <Sparkles className="w-12 h-12 text-slate-600 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-white">No Dataset Selected</h3>
        <p className="text-xs text-slate-400 mt-1">
          Please upload or select a dataset first to enable the AI Retail Assistant.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-8.5rem)]">
      {/* Header Info */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              RetailIQ Intelligence Assistant
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Contextual Chat
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Querying <span className="text-indigo-400 font-medium">{activeDataset.filename}</span>
              {conversationId && (
                <span className="ml-2 font-mono text-[10px] text-slate-500">
                  (Session: {conversationId.slice(0, 14)})
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Conversation Action Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleNewChat}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition shadow-sm active:scale-95"
            title="Start a fresh conversation thread with cleared context"
          >
            <PlusCircle className="w-3.5 h-3.5 text-indigo-400" />
            <span>New Chat</span>
          </button>
          <button
            onClick={handleClearHistory}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-300 border border-slate-700 hover:border-red-500/30 transition shadow-sm active:scale-95"
            title="Clear conversation history for this dataset"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Chat Messages Log */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id || idx}
              className={`flex items-start space-x-3 ${isUser ? 'flex-row-reverse space-x-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isUser
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-indigo-600/30 border border-indigo-500/40 text-indigo-400'
                }`}
              >
                {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed shadow-sm ${
                  isUser
                    ? 'bg-indigo-600 text-white rounded-tr-none'
                    : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none whitespace-pre-wrap'
                }`}
              >
                <div className="font-sans prose prose-invert max-w-none text-xs sm:text-sm">
                  {msg.content}
                </div>

                {/* Sources info tags for assistant */}
                {!isUser && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center flex-wrap gap-1.5 text-[10px] text-slate-400">
                    <Database className="w-3 h-3 text-indigo-400" />
                    <span>RAG Grounding:</span>
                    {msg.sources.map((src, sIdx) => (
                      <span
                        key={sIdx}
                        className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-slate-300"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-center space-x-2">
              <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
              <span>Analyzing dataset vectors & synthesizing response...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Follow-up Pills */}
      <div className="py-2 flex items-center gap-1.5 overflow-x-auto text-xs no-scrollbar">
        <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="text-[11px] text-slate-500 font-medium shrink-0">Try asking:</span>
        {(followups.length > 0 ? followups : starterQuestions).map((q, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(q)}
            disabled={loading}
            className="whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-indigo-600/20 hover:border-indigo-500/30 border border-slate-700/60 text-slate-300 text-[11px] transition-all shrink-0 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="pt-2"
      >
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder={`Ask a sales question about ${activeDataset.filename}...`}
            disabled={loading}
            className="w-full bg-slate-900 border border-slate-700 rounded-2xl py-3 pl-4 pr-12 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors disabled:opacity-50 shadow-inner"
          />
          <button
            type="submit"
            disabled={!inputQuery.trim() || loading}
            className="absolute right-2 p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-30 disabled:hover:bg-indigo-600 transition-all"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}


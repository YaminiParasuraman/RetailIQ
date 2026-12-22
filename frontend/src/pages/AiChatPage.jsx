import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  Lightbulb,
  PlusCircle,
  Trash2,
  Database,
} from 'lucide-react';
import { chatApi } from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/ToastProvider';

const STARTER_QUESTIONS = [
  'What is my total sales performance?',
  'Which products generate the highest revenue?',
  'Which category contributes the most revenue?',
  'How can I improve profitability?',
];

export default function AiChatPage({ activeDataset }) {
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [followups, setFollowups] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const messagesEndRef = useRef(null);
  const { addToast } = useToast();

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
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: `Hello! I am your **RetailIQ AI Analyst**. I have analyzed **${activeDataset.filename}** (${activeDataset.row_count} transactions). Ask me anything about revenue, top products, categories, or trends.`,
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
          content: `Started a fresh conversation session for **${activeDataset.filename}**. What would you like to analyze?`,
          sources: ['new_session'],
          created_at: new Date().toISOString(),
        },
      ]);
      addToast('Started new conversation', 'success');
    } catch (err) {
      console.error('Failed to start new chat:', err);
      addToast('Could not start new conversation', 'error');
    }
  };

  const handleClearHistory = async () => {
    if (!activeDataset?.id) return;
    try {
      await chatApi.clearHistory(activeDataset.id, conversationId);
      setFollowups([]);
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          content: `Chat history cleared for **${activeDataset.filename}**. Ask a new question to begin.`,
          sources: ['cleared'],
          created_at: new Date().toISOString(),
        },
      ]);
      addToast('Conversation history cleared', 'success');
    } catch (err) {
      console.error('Failed to clear history:', err);
      addToast('Failed to clear chat history', 'error');
    } finally {
      setConfirmClearOpen(false);
    }
  };

  const handleSend = async (questionText = inputQuery) => {
    const trimmed = questionText.trim();
    if (!trimmed || !activeDataset?.id || loading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setLoading(true);
    setFollowups([]);

    try {
      const res = await chatApi.ask(activeDataset.id, trimmed, conversationId);
      if (res.conversation_id) {
        setConversationId(res.conversation_id);
      }
      const assistantMsg = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.answer || 'No response received.',
        sources: res.sources || [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (Array.isArray(res.follow_up_questions)) {
        setFollowups(res.follow_up_questions);
      }
    } catch (err) {
      console.error('AI chat error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, I encountered an issue reaching the AI service. Please try again.',
          isError: true,
          created_at: new Date().toISOString(),
        },
      ]);
      addToast('Failed to get AI response', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!activeDataset) {
    return (
      <EmptyState
        icon={Bot}
        title="No Dataset Selected"
        description="Upload or select a retail dataset to start chatting with the RetailIQ AI Assistant."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="RetailIQ AI Assistant"
        description="Your intelligent business analysis companion."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F7F6F0] border border-[#E8EAE5] text-[#202923] text-xs font-semibold transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-[#21845B]" />
              <span>New Chat</span>
            </button>
            <button
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#D9534F]/10 border border-[#E8EAE5] text-[#7B837D] hover:text-[#D9534F] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Panel: Context & Suggested Questions */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white rounded-2xl border border-[#E8EAE5] p-4 shadow-[0_1px_3px_rgba(32,41,35,0.04)]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7B837D]">
              <Database className="w-3.5 h-3.5 text-[#21845B]" />
              <span>Active Context</span>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#202923] truncate">
              {activeDataset.filename}
            </p>
            <p className="text-xs text-[#7B837D] mt-0.5">
              {Number(activeDataset.row_count || 0).toLocaleString()} records indexed
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8EAE5] p-4 shadow-[0_1px_3px_rgba(32,41,35,0.04)]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#7B837D] mb-3">
              <Lightbulb className="w-3.5 h-3.5 text-[#E58A43]" />
              <span>Suggested Questions</span>
            </div>
            <div className="space-y-2">
              {STARTER_QUESTIONS.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q)}
                  disabled={loading}
                  className="w-full text-left text-xs text-[#202923] bg-[#F7F6F0] hover:bg-[#E6F1E9] hover:text-[#173D32] border border-[#E8EAE5] rounded-xl px-3 py-2.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-[#E8EAE5] shadow-[0_1px_3px_rgba(32,41,35,0.04)] flex flex-col h-[calc(100dvh-210px)] min-h-[420px] max-h-[720px]">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isUser
                        ? 'bg-[#173D32] text-white'
                        : 'bg-[#E6F1E9] text-[#21845B]'
                    }`}
                  >
                    {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-[#E2F3E3] text-[#17231A] border border-[#65D46E]/30 rounded-tr-sm'
                        : msg.isError
                        ? 'bg-[#D9534F]/10 border border-[#D9534F]/30 text-[#D9534F] rounded-tl-sm'
                        : 'bg-[#F4F7F3] border border-[#E6ECE5] text-[#17231A] rounded-tl-sm'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#E6F1E9] text-[#21845B] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 animate-pulse" />
                </div>
                <div className="bg-[#F7F6F0] border border-[#E8EAE5] rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-[#7B837D]">
                  Analyzing your retail data...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Follow-up suggestions */}
          {followups.length > 0 && (
            <div className="px-4 sm:px-6 py-2 border-t border-[#E8EAE5] flex flex-wrap gap-2 bg-[#F7F6F0]/60">
              {followups.map((fq, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(fq)}
                  className="text-xs px-3 py-1 rounded-full bg-white border border-[#E8EAE5] text-[#21845B] hover:bg-[#E6F1E9] transition-colors cursor-pointer"
                >
                  {fq}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <div className="p-4 border-t border-[#E8EAE5] bg-white rounded-b-2xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2.5"
            >
              <textarea
                rows={1}
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask a question about your sales, products, or trends..."
                className="flex-1 resize-none rounded-xl bg-[#F7F6F0] border border-[#E8EAE5] px-4 py-2.5 text-sm text-[#202923] placeholder-[#7B837D] focus:outline-none focus:border-[#21845B]"
              />
              <button
                type="submit"
                disabled={loading || !inputQuery.trim()}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-[#173A22] hover:bg-[#102A1A] active:bg-[#102A1A] disabled:opacity-50 text-[#65D46E] transition-colors cursor-pointer shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Conversation History"
        message={`Are you sure you want to clear the chat history for "${activeDataset.filename}"?`}
        confirmLabel="Clear History"
        destructive
        onConfirm={handleClearHistory}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}

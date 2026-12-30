import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  PlusCircle,
  Trash2,
  Database,
  Copy,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  ChevronDown,
  ChevronUp,
  Check,
} from 'lucide-react';
import { chatApi } from '../services/api';
import { useCurrency } from '../context/CurrencyContext';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/ToastProvider';

const QUESTION_CATEGORIES = [
  {
    title: 'Sales Performance',
    questions: [
      'What is my total revenue?',
      'How are my sales performing over time?',
      'Which months generate the most revenue?',
    ],
  },
  {
    title: 'Product Performance',
    questions: [
      'Which products generate the highest revenue?',
      'Which products have the lowest profitability?',
      'Which categories perform best?',
    ],
  },
  {
    title: 'Customer Insights',
    questions: [
      'Who are my most valuable customers?',
      'Which customer segments contribute the most revenue?',
      'Which customers purchase most frequently?',
    ],
  },
  {
    title: 'Regional Performance',
    questions: [
      'Which region generates the highest revenue?',
      'Which cities have the strongest sales?',
      'Which regions have low profitability?',
    ],
  },
  {
    title: 'Business Recommendations',
    questions: [
      'How can I improve profitability?',
      'Which products should I focus on?',
      'Where should I reduce unnecessary discounts?',
    ],
  },
];

function renderInline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#123044]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-[#F2F8FA] text-[#087E8B] font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function MarkdownText({ content }) {
  const lines = String(content || '').split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i++;
      continue;
    }

    // Markdown table
    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const parseRow = (r) =>
        r
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim());
      const headers = parseRow(tableLines[0]);
      const bodyRows = tableLines.slice(2).map(parseRow);
      elements.push(
        <div key={`tbl-${i}`} className="overflow-x-auto my-2 rounded-xl border border-[#E2EAEE]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7FAFB] text-[#647985] border-b border-[#E2EAEE]">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="py-2 px-3 font-semibold whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAEE]">
              {bodyRows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="py-2 px-3 whitespace-nowrap text-[#183344]">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={i} className="text-xs font-bold uppercase tracking-wider text-[#087E8B] mt-2">
          {renderInline(line.slice(4))}
        </h4>
      );
      i++;
      continue;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      elements.push(
        <h3 key={i} className="text-sm font-bold text-[#123044] mt-2">
          {renderInline(line.replace(/^#{1,2}\s+/, ''))}
        </h3>
      );
      i++;
      continue;
    }

    // Bullet list
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items = [];
      while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="list-disc list-inside space-y-1 text-xs sm:text-sm text-[#183344]">
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`ol-${i}`} className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-[#183344]">
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    elements.push(
      <p key={i} className="text-xs sm:text-sm leading-relaxed text-[#183344] break-words">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-2">{elements}</div>;
}

export default function AiChatPage({ activeDataset }) {
  const { displayCurrency } = useCurrency();
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [followups, setFollowups] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [openCategory, setOpenCategory] = useState('Sales Performance');
  const [showMobileSuggestions, setShowMobileSuggestions] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [feedback, setFeedback] = useState({});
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
            content: `Hello! I'm your **RetailIQ AI Analyst**. I can help you understand sales, discover product opportunities, analyse customer behaviour, and improve profitability for **${activeDataset.filename}**.`,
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
          created_at: new Date().toISOString(),
        },
      ]);
    } catch {
      addToast('Unable to start new conversation', 'error');
    }
  };

  const handleClearHistory = async () => {
    if (!activeDataset?.id) return;
    try {
      await chatApi.clearHistory(activeDataset.id, conversationId);
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          content: `Conversation cleared. Ask a new question about **${activeDataset.filename}**.`,
          created_at: new Date().toISOString(),
        },
      ]);
      setFollowups([]);
      addToast('Conversation cleared', 'success');
    } catch {
      addToast('Failed to clear conversation', 'error');
    } finally {
      setConfirmClearOpen(false);
    }
  };

  const handleSend = async (overrideText = null) => {
    const trimmed = (overrideText !== null ? overrideText : inputQuery).trim();
    if (!trimmed || loading || !activeDataset?.id) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === null) setInputQuery('');
    setLoading(true);
    setFollowups([]);

    try {
      const res = await chatApi.ask(
        activeDataset.id,
        trimmed,
        conversationId,
        'default_user',
        displayCurrency
      );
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
      if (Array.isArray(res.suggested_followups)) {
        setFollowups(res.suggested_followups);
      } else if (Array.isArray(res.follow_up_questions)) {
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

  const handleCopy = (msg) => {
    navigator.clipboard?.writeText(msg.content || '');
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
    addToast('Copied response to clipboard', 'success');
  };

  const handleRegenerate = (index) => {
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        handleSend(messages[i].content);
        return;
      }
    }
  };

  if (!activeDataset) {
    return (
      <EmptyState
        icon={Bot}
        title="No Dataset Selected"
        description="Upload or select a retail dataset to start chatting with the RetailIQ AI Analyst."
        actionLabel="Select Dataset"
        actionTo="/datasets"
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="RetailIQ AI Analyst"
        description="Your intelligent retail business companion. Ask questions, discover opportunities, and make data-driven decisions."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F7FAFB] border border-[#E2EAEE] text-[#183344] text-xs font-semibold transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-[#087E8B]" />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#D9534F]/10 border border-[#E2EAEE] text-[#647985] hover:text-[#D9534F] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear</span>
            </button>
          </div>
        }
      />

      {/* Mobile Suggested Questions Toggle */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileSuggestions((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white border border-[#E2EAEE] text-xs font-semibold text-[#183344]"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#087E8B]" />
            Suggested Business Questions
          </span>
          {showMobileSuggestions ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showMobileSuggestions && (
          <div className="mt-2 p-3 rounded-xl bg-white border border-[#E2EAEE] space-y-2">
            {QUESTION_CATEGORIES[0].questions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setShowMobileSuggestions(false);
                  handleSend(q);
                }}
                className="w-full text-left text-xs px-3 py-2 rounded-lg bg-[#F7FAFB] hover:bg-[#E3F4F6] text-[#183344]"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Two-Column Workspace */}
      <div className="flex flex-col lg:flex-row gap-5 items-stretch">
        {/* Left Panel: Active Context + Suggested Questions */}
        <aside className="hidden lg:flex lg:w-80 shrink-0 flex-col gap-4">
          {/* Active Dataset Context */}
          <div className="bg-white rounded-2xl border border-[#E2EAEE] p-4 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#647985]">
                Active Context
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087E8B] bg-[#E6F5F6] px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#087E8B]" />
                Ready
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#183344] truncate">
              <Database className="w-4 h-4 text-[#087E8B] shrink-0" />
              <span className="truncate">{activeDataset.filename}</span>
            </div>
            <div className="text-xs text-[#647985] flex items-center justify-between pt-1 border-t border-[#E2EAEE]">
              <span>{Number(activeDataset.row_count || 0).toLocaleString()} records</span>
              <span>Currency: <strong className="text-[#087E8B]">{displayCurrency}</strong></span>
            </div>
          </div>

          {/* Suggested Business Questions */}
          <div className="bg-white rounded-2xl border border-[#E2EAEE] p-4 shadow-sm space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#647985] mb-2">
              Suggested Questions
            </div>
            {QUESTION_CATEGORIES.map((cat) => {
              const isOpen = openCategory === cat.title;
              return (
                <div key={cat.title} className="border border-[#E2EAEE] rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenCategory(isOpen ? '' : cat.title)}
                    className="w-full px-3 py-2 bg-[#F7FAFB] flex items-center justify-between text-xs font-semibold text-[#183344] cursor-pointer"
                  >
                    <span>{cat.title}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  {isOpen && (
                    <div className="p-2 space-y-1 bg-white">
                      {cat.questions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={loading}
                          onClick={() => handleSend(q)}
                          className="w-full text-left text-xs px-2.5 py-2 rounded-lg text-[#183344] hover:bg-[#E3F4F6] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Chat Panel */}
        <div className="flex-1 min-w-0 bg-white rounded-2xl border border-[#E2EAEE] shadow-sm flex flex-col h-[calc(100vh-15rem)] min-h-[460px]">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id || idx}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-[#087E8B] text-white flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] min-w-0 rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-[#123044] text-white text-xs sm:text-sm'
                        : 'bg-[#F7FAFB] border border-[#E2EAEE] text-[#183344]'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    ) : (
                      <div className="space-y-2">
                        <MarkdownText content={msg.content} />
                        {msg.id !== 'welcome' && !msg.isError && (
                          <div className="flex items-center gap-2 pt-2 border-t border-[#E2EAEE]/70 text-[11px] text-[#647985]">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg)}
                              aria-label="Copy response"
                              className="inline-flex items-center gap-1 hover:text-[#087E8B] cursor-pointer"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(idx)}
                              aria-label="Regenerate response"
                              className="inline-flex items-center gap-1 hover:text-[#087E8B] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Regenerate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setFeedback((f) => ({ ...f, [msg.id]: 'up' }))}
                              aria-label="Helpful"
                              className={`p-1 rounded cursor-pointer ${
                                feedback[msg.id] === 'up' ? 'text-[#087E8B]' : 'hover:text-[#087E8B]'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setFeedback((f) => ({ ...f, [msg.id]: 'down' }))}
                              aria-label="Not helpful"
                              className={`p-1 rounded cursor-pointer ${
                                feedback[msg.id] === 'down' ? 'text-[#D9534F]' : 'hover:text-[#D9534F]'
                              }`}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-[#E6F5F6] text-[#087E8B] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#087E8B] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="px-4 py-3 rounded-2xl bg-[#F7FAFB] border border-[#E2EAEE] text-xs text-[#647985]">
                  Analyzing your dataset in {displayCurrency}...
                </div>
              </div>
            )}

            {followups.length > 0 && !loading && (
              <div className="flex flex-wrap gap-2 pt-1">
                {followups.map((fq, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSend(fq)}
                    className="text-xs px-3 py-1.5 rounded-full bg-[#E6F5F6] hover:bg-[#40C4D8]/25 text-[#087E8B] font-medium transition-colors cursor-pointer"
                  >
                    {fq}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="p-3 sm:p-4 border-t border-[#E2EAEE] bg-[#F7FAFB] rounded-b-2xl">
            <div className="flex items-end gap-2 bg-white border border-[#E2EAEE] focus-within:border-[#40C4D8] rounded-2xl p-2">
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
                placeholder="Ask about your sales, products, customers, or business performance..."
                aria-label="Ask RetailIQ AI Analyst"
                className="flex-1 resize-none bg-transparent px-2 py-1.5 text-xs sm:text-sm text-[#183344] placeholder-[#91A1AA] focus:outline-none max-h-32"
              />
              <button
                type="button"
                disabled={!inputQuery.trim() || loading}
                onClick={() => handleSend()}
                aria-label="Send message"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#087E8B] hover:bg-[#123044] disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Conversation"
        description="Are you sure you want to clear the current conversation history?"
        confirmLabel="Clear"
        onConfirm={handleClearHistory}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}

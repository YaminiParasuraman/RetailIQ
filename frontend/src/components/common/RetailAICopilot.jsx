import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Sparkles,
  Bot,
  User,
  Send,
  X,
  Maximize2,
  Minimize2,
  PlusCircle,
  Copy,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  Check,
} from 'lucide-react';
import { chatApi } from '../../services/api';
import { useCurrency } from '../../context/CurrencyContext';
import { useToast } from '../ui/ToastProvider';

const PAGE_SUGGESTIONS = {
  '/': {
    label: 'Dashboard',
    questions: [
      'How is my business performing?',
      'What are my biggest opportunities?',
      'Which areas need attention?',
    ],
  },
  '/sales': {
    label: 'Sales Analytics',
    questions: [
      'Which month performed best?',
      'How are my sales performing over time?',
      'Which region generates the most revenue?',
    ],
  },
  '/product': {
    label: 'Product Analytics',
    questions: [
      'Which products are most profitable?',
      'Which products are underperforming?',
      'Which category should I focus on?',
    ],
  },
  '/customer': {
    label: 'Customer Analytics',
    questions: [
      'Who are my most valuable customers?',
      'Which customer segment contributes most?',
      'How can I improve customer retention?',
    ],
  },
  '/regional': {
    label: 'Regional Analytics',
    questions: [
      'Which region generates the highest revenue?',
      'Which cities have the strongest sales?',
      'Which regions have low profitability?',
    ],
  },
  '/forecasting': {
    label: 'Sales Forecasting',
    questions: [
      'What is my expected future revenue?',
      'How reliable is this forecast?',
      'What trends should I watch?',
    ],
  },
  '/ml-studio': {
    label: 'ML Studio',
    questions: [
      'Explain my customer segments.',
      'Which unusual sales need review?',
      'What product bundles should I create?',
    ],
  },
  '/explorer': {
    label: 'Data Explorer',
    questions: [
      'Find low-profit transactions.',
      'Which products have the highest discounts?',
      'What is my average order value?',
    ],
  },
};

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
        <code key={idx} className="px-1 py-0.5 rounded bg-[#F2F8FA] text-[#087E8B] font-mono text-[11px]">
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
    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const parseRow = (r) => r.split('|').slice(1, -1).map((c) => c.trim());
      const headers = parseRow(tableLines[0]);
      const bodyRows = tableLines.slice(2).map(parseRow);
      elements.push(
        <div key={`tbl-${i}`} className="overflow-x-auto my-2 rounded-xl border border-[#E2EAEE]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7FAFB] text-[#647985] border-b border-[#E2EAEE]">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="py-1.5 px-2.5 font-semibold whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2EAEE]">
              {bodyRows.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="py-1.5 px-2.5 whitespace-nowrap text-[#183344]">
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
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items = [];
      while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <ul key={`ul-${i}`} className="list-disc list-inside space-y-1 text-xs text-[#183344]">
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it)}</li>
          ))}
        </ul>
      );
      continue;
    }
    elements.push(
      <p key={i} className="text-xs leading-relaxed text-[#183344] break-words">
        {renderInline(line)}
      </p>
    );
    i++;
  }
  return <div className="space-y-1.5">{elements}</div>;
}

export default function RetailAICopilot({ activeDataset, dateRange = 'all' }) {
  const location = useLocation();
  const { displayCurrency } = useCurrency();
  const { addToast } = useToast();

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [feedback, setFeedback] = useState({});
  const messagesEndRef = useRef(null);

  const pageMeta = useMemo(
    () =>
      PAGE_SUGGESTIONS[location.pathname] || {
        label: 'RetailIQ',
        questions: [
          'What is my total revenue?',
          'Which products generate the highest revenue?',
          'How can I improve profitability?',
        ],
      },
    [location.pathname]
  );

  useEffect(() => {
    if (activeDataset?.id && messages.length === 0) {
      chatApi
        .getHistory(activeDataset.id, null)
        .then((history) => {
          if (Array.isArray(history) && history.length > 0) {
            setMessages(history);
            setConversationId(history[history.length - 1].conversation_id || null);
          } else {
            setMessages([
              {
                id: 'welcome',
                role: 'assistant',
                content: `Hello! I'm your **RetailIQ AI Copilot** for **${activeDataset.filename}**. Ask me anything about your sales, products, customers, or forecasts.`,
              },
            ]);
          }
        })
        .catch(() => {});
    }
  }, [activeDataset?.id]);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open]);

  const handleNewChat = async () => {
    if (!activeDataset?.id) return;
    try {
      const res = await chatApi.startNewConversation(activeDataset.id);
      setConversationId(res.conversation_id);
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          content: `Started a new conversation for **${activeDataset.filename}** (${displayCurrency}).`,
        },
      ]);
    } catch {
      addToast('Unable to start new conversation', 'error');
    }
  };

  const handleSend = async (overrideText = null) => {
    const trimmed = (overrideText !== null ? overrideText : inputQuery).trim();
    if (!trimmed || loading || !activeDataset?.id) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === null) setInputQuery('');
    setLoading(true);

    try {
      const res = await chatApi.ask(
        activeDataset.id,
        trimmed,
        conversationId,
        'default_user',
        displayCurrency
      );
      if (res.conversation_id) setConversationId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: res.answer || 'No response received.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, I encountered an issue reaching the AI service. Please try again.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (msg) => {
    navigator.clipboard?.writeText(msg.content || '');
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
    addToast('Copied to clipboard', 'success');
  };

  const handleRegenerate = (index) => {
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        handleSend(messages[i].content);
        return;
      }
    }
  };

  return (
    <>
      {/* Floating AI Copilot Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open RetailIQ AI Copilot"
          title="AI Copilot"
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-[#123044] to-[#087E8B] text-white shadow-[0_8px_24px_rgba(18,48,68,0.28)] ring-2 ring-[#40C4D8]/50 hover:scale-105 transition-transform flex items-center justify-center cursor-pointer"
        >
          <Sparkles className="w-6 h-6 text-[#A5EAF0]" />
        </button>
      )}

      {/* Floating / Expanded Chat Panel */}
      {open && (
        <div
          className={`fixed z-50 bg-white border border-[#E2EAEE] shadow-[0_16px_48px_rgba(13,38,54,0.24)] flex flex-col overflow-hidden transition-all duration-200 ${
            expanded
              ? 'inset-3 sm:inset-6 rounded-2xl'
              : 'inset-0 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[410px] sm:h-[600px] sm:rounded-2xl'
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#123044] to-[#183B4E] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#087E8B] ring-1 ring-[#40C4D8]/40 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-[#A5EAF0]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-none truncate">RetailIQ AI Copilot</div>
                <div className="text-[11px] text-[#A5EAF0]/80 mt-1 truncate">
                  {pageMeta.label} · {displayCurrency} · {dateRange}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleNewChat}
                title="New Chat"
                aria-label="New Chat"
                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                title={expanded ? 'Compact view' : 'Expand workspace'}
                aria-label={expanded ? 'Compact view' : 'Expand workspace'}
                className="hidden sm:flex p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close Copilot"
                aria-label="Close Copilot"
                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F2F8FA]/60">
            {!activeDataset ? (
              <div className="p-4 rounded-xl bg-white border border-[#E2EAEE] text-xs text-[#647985]">
                Select or upload a dataset to start asking questions.
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id || idx}
                    className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-7 h-7 rounded-lg bg-[#087E8B] text-white flex items-center justify-center shrink-0">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div
                      className={`max-w-[85%] min-w-0 rounded-2xl px-3.5 py-2.5 ${
                        isUser
                          ? 'bg-[#123044] text-white text-xs'
                          : 'bg-white border border-[#E2EAEE] text-[#183344]'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      ) : (
                        <div className="space-y-2">
                          <MarkdownText content={msg.content} />
                          {msg.id !== 'welcome' && !msg.isError && (
                            <div className="flex items-center gap-2 pt-1.5 border-t border-[#E2EAEE]/70 text-[10px] text-[#647985]">
                              <button
                                type="button"
                                onClick={() => handleCopy(msg)}
                                className="inline-flex items-center gap-1 hover:text-[#087E8B] cursor-pointer"
                              >
                                {copiedId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegenerate(idx)}
                                className="inline-flex items-center gap-1 hover:text-[#087E8B] cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Regenerate</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setFeedback((f) => ({ ...f, [msg.id]: 'up' }))}
                                className={`p-0.5 cursor-pointer ${feedback[msg.id] === 'up' ? 'text-[#087E8B]' : ''}`}
                                aria-label="Helpful"
                              >
                                <ThumbsUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setFeedback((f) => ({ ...f, [msg.id]: 'down' }))}
                                className={`p-0.5 cursor-pointer ${feedback[msg.id] === 'down' ? 'text-[#D9534F]' : ''}`}
                                aria-label="Not helpful"
                              >
                                <ThumbsDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {isUser && (
                      <div className="w-7 h-7 rounded-lg bg-[#E6F5F6] text-[#087E8B] flex items-center justify-center shrink-0">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {loading && (
              <div className="text-xs text-[#647985] px-2">
                Analyzing {activeDataset?.filename} in {displayCurrency}...
              </div>
            )}

            {/* Contextual Suggested Questions */}
            {activeDataset && !loading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {pageMeta.questions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-[#E6F5F6] hover:bg-[#40C4D8]/25 text-[#087E8B] font-medium transition-colors cursor-pointer text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="p-3 border-t border-[#E2EAEE] bg-white shrink-0">
            <div className="flex items-end gap-2 bg-[#F7FAFB] border border-[#E2EAEE] focus-within:border-[#40C4D8] rounded-xl p-1.5">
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
                placeholder="Ask about your sales, products, or trends..."
                aria-label="Ask RetailIQ AI Copilot"
                className="flex-1 resize-none bg-transparent px-2 py-1.5 text-xs text-[#183344] placeholder-[#91A1AA] focus:outline-none max-h-24"
              />
              <button
                type="button"
                disabled={!inputQuery.trim() || loading || !activeDataset}
                onClick={() => handleSend()}
                aria-label="Send message"
                className="min-w-[36px] min-h-[36px] rounded-lg bg-[#087E8B] hover:bg-[#123044] disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

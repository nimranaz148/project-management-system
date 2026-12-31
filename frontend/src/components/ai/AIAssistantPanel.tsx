"use client";

import api, { getErrorMessage } from "@/lib/api";
import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, X, Send, User } from "lucide-react";
import { Input } from "@/components/ui/input";

/** Renders the small Markdown the assistant uses: **bold** and "- " bullets. */
function Reply({ text }: { text: string }) {
    const inline = (line: string) =>
        line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
            part.startsWith("**") && part.endsWith("**") ? <strong key={i} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong> : part
        );
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    return (
        <div className="space-y-1.5">
            {lines.map((line, i) =>
                /^[-*•]\s+/.test(line) ? (
                    <div key={i} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-slate-400" /><span>{inline(line.replace(/^[-*•]\s+/, ""))}</span></div>
                ) : (
                    <p key={i}>{inline(line)}</p>
                )
            )}
        </div>
    );
}

export function AIAssistantPanel() {
    // On a project page the assistant answers about that project; elsewhere about all of yours
    const projectId = usePathname().match(/\/dashboard\/projects\/([a-f0-9]{24})/)?.[1];
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<{role: 'user' | 'ai', content: string}[]>([
        { role: 'ai', content: "Hi! Ask me about your projects: what is at risk, what is overdue, or who is working on what. I answer from your real tasks." }
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        if (isOpen) {
            scrollToBottom();
        }
    }, [messages, isOpen]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMsg = input.trim();
        setInput("");
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setLoading(true);

        try {
            // Shared API client: correct base URL in every environment, cookies and token refresh included
            const res = await api.post("/ai/chat", projectId ? { prompt: userMsg, projectId } : { prompt: userMsg });
            
            setMessages(prev => [...prev, { role: 'ai', content: res.data.data?.reply || res.data.data }]);
        } catch (error) {
            setMessages(prev => [...prev, { role: 'ai', content: getErrorMessage(error, "Sorry, the AI is unavailable right now.") }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            {/* Floating Action Button */}
            {!isOpen && (
                <button 
                    onClick={() => setIsOpen(true)}
                    aria-label="Ask AI"
                    className="fixed bottom-6 right-6 z-50 flex h-10 items-center gap-2 rounded-full bg-slate-900 pl-3 pr-4 text-[13px] font-medium text-white shadow-lg shadow-slate-900/20 ring-1 ring-white/10 transition hover:bg-slate-800"
                >
                    <Sparkles className="h-4 w-4 text-blue-300" />
                    Ask AI
                </button>
            )}

            {/* Chat Panel */}
            <div className={`fixed bottom-6 right-6 w-[calc(100vw-3rem)] max-w-96 bg-white border border-slate-200/80 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.1)] rounded-xl z-50 overflow-hidden transition-all duration-300 transform origin-bottom-right ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`}>
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                    <div className="flex items-center gap-3 relative z-10">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50">
                            <Sparkles className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-slate-900">Ask AI</h3>
                            <p className="text-[11px] text-slate-500">Plans, breakdowns and answers</p>
                        </div>
                    </div>
                    <button onClick={() => setIsOpen(false)} aria-label="Close" className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700">
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Messages */}
                <div className="h-[400px] overflow-y-auto p-4 space-y-4 bg-slate-50/50">
                    {messages.map((msg, i) => (
                        <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-slate-200' : 'bg-blue-50'}`}>
                                {msg.role === 'user' ? <User className="w-4 h-4 text-slate-600" /> : <Sparkles className="h-3.5 w-3.5 text-blue-600" />}
                            </div>
                            <div className={`p-3 rounded-2xl max-w-[80%] text-sm font-medium leading-relaxed ${msg.role === 'user' ? 'bg-slate-900 text-white rounded-tr-sm' : 'bg-white border border-slate-200 text-slate-700 rounded-tl-sm shadow-sm'}`}>
                                {msg.role === 'ai' ? <Reply text={msg.content} /> : msg.content}
                            </div>
                        </div>
                    ))}
                    {loading && (
                        <div className="flex gap-3">
                            <div className="w-7 h-7 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                            </div>
                            <div className="p-4 rounded-2xl bg-white border border-slate-200 rounded-tl-sm shadow-sm flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" />
                                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]" />
                                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]" />
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 bg-white border-t border-slate-100">
                    <form onSubmit={handleSend} className="relative flex items-center">
                        <Input 
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={projectId ? "Ask about this project..." : "Ask about your projects..."}
                            className="h-12 rounded-full bg-slate-50 border-slate-200 pr-12 focus:border-slate-900 font-medium"
                        />
                        <button 
                            type="submit"
                            disabled={!input.trim() || loading}
                            className="absolute right-1.5 w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-slate-900 transition-colors"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </form>
                </div>
            </div>
        </>
    );
}

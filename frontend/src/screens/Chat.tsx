import { useState, useRef, useEffect, KeyboardEvent, useCallback, ChangeEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Sparkles, Copy, ThumbsUp, ThumbsDown, ArrowDown, ImagePlus, X, AlertTriangle, Lock } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { StreamingMessage } from "@/components/chat/StreamingMessage";
import AgentThinkingCard from "@/components/chat/AgentThinkingCard";
import MeshBackground from "@/components/chat/MeshBackground";
import UsageIndicator from "@/components/chat/UsageIndicator";
import {
  createConversation,
  getConversation,
  streamMessage,
  submitFeedback,
  type Message as ApiMessage,
} from "@/lib/api";


//* ─── Types ─── */
interface Message {
  id: string;
  role: "user" | "ai";
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

function toUiMessage(m: ApiMessage): Message {
  return {
    id: String(m.id),
    role: m.role === "assistant" ? "ai" : "user",
    content: m.content,
    timestamp: new Date(m.createdAt),
  };
}

/* ═══════════════════════════════════════════
   MAIN APP
═══════════════════════════════════════════ */
export default function App() {
  const router = useRouter();
  const params = useParams<{ chatId?: string }>();
  const routeChatId = typeof params?.chatId === "string" ? params.chatId : undefined;
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const queryClient = useQueryClient();

  const isClerkEnabled = typeof process !== 'undefined' && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!isClerkEnabled) {
    return null;
  }

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const [messageFeedback, setMessageFeedback] = useState<Record<string, "like" | "dislike" | null>>({});
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string | undefined>(routeChatId);
  const [isBlocked, setIsBlocked] = useState(false);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [dailyLimitInfo, setDailyLimitInfo] = useState<{ current: number; max: number } | null>(null);

  // Image upload state
  const [selectedImage, setSelectedImage] = useState<string | null>(null); // base64
  const [selectedImageMime, setSelectedImageMime] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isCreatingConversation = useRef(false);
  const hasInvalidatedConversations = useRef(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const copyMessage = (id: string, content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 2000);
    });
  };

  const toggleFeedback = async (id: string, vote: "like" | "dislike") => {
    setMessageFeedback((prev) => ({ ...prev, [id]: prev[id] === vote ? null : vote }));
    // Send feedback to backend
    if (token && currentChatId) {
      try {
        await submitFeedback(token, {
          conversationId: currentChatId,
          messageId: id,
          type: vote,
        });
      } catch (e) {
        console.error("Failed to submit feedback:", e);
      }
    }
  };

  const scrollToBottom = useCallback(() => {
    const container = scrollContainerRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  // Auto-scroll while streaming / sending
  useEffect(() => {
    if (isTyping || sending) {
      const interval = setInterval(() => {
        const container = scrollContainerRef.current;
        if (container) container.scrollTo({ top: container.scrollHeight, behavior: "auto" });
      }, 50);
      return () => clearInterval(interval);
    }
  }, [isTyping, sending]);

  // Show/hide scroll to bottom button
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 150);
    };
    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  // Fetch Clerk token for API calls
  const tokenQuery = useQuery({
    queryKey: ["chat-token"],
    queryFn: async () => {
      const freshToken = await getToken({ skipCache: true });
      return freshToken;
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: 1 * 60 * 1000,
  });
  const token = tokenQuery.data ?? null;

  // Load existing conversation messages when opening /chat/[chatId]
  const { data: convData } = useQuery({
    queryKey: ["conversation", currentChatId, token],
    queryFn: () => getConversation(token!, currentChatId!),
    enabled: !!currentChatId && !!token,
    staleTime: 5 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!currentChatId || !convData?.messages) return;
    if (messages.length > 0 || sending) return;
    const apiMessages = convData.messages ?? [];
    if (apiMessages.length > 0) {
      setMessages(apiMessages.map(toUiMessage));
    }
    // Check if conversation is blocked
    if ((convData as any)?.isBlocked) {
      setIsBlocked(true);
    }
  }, [currentChatId, convData?.messages, messages.length, sending]);

  // Image upload handler
  const handleImageSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      alert("يرجى اختيار صورة فقط.");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert("الحد الأقصى لحجم الصورة هو 5 ميجابايت.");
      return;
    }

    setSelectedImageMime(file.type);
    setImagePreviewUrl(URL.createObjectURL(file));

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data:image/xxx;base64, prefix
      const base64 = result.split(",")[1];
      setSelectedImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setSelectedImage(null);
    setSelectedImageMime(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const sendMessage = useCallback(
    async (text: string) => {
      if ((!text.trim() && !selectedImage) || !token || sending || isBlocked || dailyLimitReached) return;
      const content = text.trim() || (selectedImage ? "حلل هذه الصورة" : "");
      if (!content) return;

      setInput("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      setSending(true);

      // Capture image data before clearing
      const imgData = selectedImage;
      const imgMime = selectedImageMime;
      clearImage();

      // Add user message immediately
      const userMsgId = Date.now().toString();
      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: "user", content, timestamp: new Date() },
      ]);
      setIsTyping(true);

      let workingChatId = currentChatId;

      try {
        // Create conversation if needed
        if (!workingChatId) {
          isCreatingConversation.current = true;
          const conv = await createConversation(token);
          if (!conv || !conv.id) {
            throw new Error("فشل في إنشاء المحادثة");
          }
          workingChatId = conv.id;
          setCurrentChatId(conv.id);

          // Load welcome message from newly created conversation
          try {
            const convFullData = await getConversation(token, conv.id);
            if (convFullData?.messages?.length > 0) {
              const welcomeMsgs = convFullData.messages.map(toUiMessage);
              // Insert welcome message BEFORE the user's message
              setMessages((prev) => {
                const userMsg = prev.find((m) => m.id === userMsgId);
                if (userMsg) {
                  return [...welcomeMsgs, userMsg];
                }
                return [...welcomeMsgs, ...prev];
              });
            }
          } catch (e) {
            console.error("Failed to load welcome message:", e);
          }

          // Update URL to include chat id (for history links)
          window.history.pushState({}, "", `/chat/${conv.id}`);
          await new Promise((resolve) => setTimeout(resolve, 100));
          isCreatingConversation.current = false;
        }

        const aiMsgId = (Date.now() + 1).toString();

        await streamMessage(
          token,
          workingChatId!,
          "user",
          content,
          imgData || undefined,
          imgMime || undefined,
          (textChunk) => {
            setIsTyping(false);
            setMessages((prev) => {
              const existingMsgIndex = prev.findIndex((m) => m.id === aiMsgId);
              if (existingMsgIndex >= 0) {
                const newMsgs = [...prev];
                newMsgs[existingMsgIndex] = {
                  ...newMsgs[existingMsgIndex],
                  content: newMsgs[existingMsgIndex].content + textChunk,
                  isStreaming: true,
                };
                return newMsgs;
              } else {
                return [
                  ...prev,
                  {
                    id: aiMsgId,
                    role: "ai" as const,
                    content: textChunk,
                    timestamp: new Date(),
                    isStreaming: true,
                  },
                ];
              }
            });

            // Scroll with each streamed chunk
            setTimeout(() => {
              const container = scrollContainerRef.current;
              if (container) {
                container.scrollTo({ top: container.scrollHeight, behavior: "auto" });
              }
            }, 0);
          },
          (errorMsg) => {
            setIsTyping(false);

            // Check for specific error types
            if (errorMsg.includes("Conversation Blocked") || errorMsg.includes("Profanity Detected") || errorMsg.includes("ألفاظ غير لائقة")) {
              setIsBlocked(true);
            }
            if (errorMsg.includes("Daily Limit") || errorMsg.includes("استنفذت عدد الرسائل")) {
              setDailyLimitReached(true);
            }

            setMessages((prev) => [
              ...prev,
              {
                id: (Date.now() + 2).toString(),
                role: "ai" as const,
                content: `⚠️ ${errorMsg}`,
                timestamp: new Date(),
              },
            ]);
          },
          () => {
            setSending(false);
            setIsTyping(false);
            setMessages((prev) =>
              prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m)),
            );
            // Refresh conversations list in sidebar once
            if (!hasInvalidatedConversations.current) {
              hasInvalidatedConversations.current = true;
              queryClient.invalidateQueries({ queryKey: ["conversations"] });
            }
          },
        );
      } catch (e: any) {
        console.error("Chat error:", e);
        isCreatingConversation.current = false;
        setIsTyping(false);
        setSending(false);

        // Parse error message for specific error types
        const errorStr = e?.message || String(e);
        if (errorStr.includes("Blocked") || errorStr.includes("ألفاظ")) {
          setIsBlocked(true);
        }
        if (errorStr.includes("429") || errorStr.includes("استنفذت")) {
          setDailyLimitReached(true);
        }

        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 3).toString(),
            role: "ai" as const,
            content: `حدث خطأ غير متوقع: ${errorStr}. يرجى المحاولة مرة أخرى.`,
            timestamp: new Date(),
          },
        ]);
      }
    },
    [token, currentChatId, sending, queryClient, isBlocked, dailyLimitReached, selectedImage, selectedImageMime],
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleTextareaInput = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + "px";
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  };

  const cards = [
    {
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      ),
      title: "محتوى السوشيال ميديا",
      desc: "بوستات، ريلز، استوريز بمحتوى يحقق engagement عالي",
      prompt: "اكتب لي محتوى احترافي لوسائل التواصل الاجتماعي",
      gradient: "from-violet-500/20 to-fuchsia-500/5",
      iconBg: "from-violet-500/15 to-violet-600/5",
      hoverBorder: "hover:border-violet-500/25",
    },
    {
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      ),
      title: "استراتيجية التسويق",
      desc: "خطط تسويقية مبنية على بيانات حقيقية وتحليل عميق",
      prompt: "ساعدني في بناء استراتيجية تسويقية فعالة",
      gradient: "from-cyan-500/20 to-blue-500/5",
      iconBg: "from-cyan-500/15 to-cyan-600/5",
      hoverBorder: "hover:border-cyan-500/25",
    },
    {
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      ),
      title: "نصوص إعلانية",
      desc: "إعلانات تحول الزوار إلى عملاء فعليين بنسب تحويل عالية",
      prompt: "اكتب لي نص إعلاني مقنع لمنتجي",
      gradient: "from-amber-500/20 to-orange-500/5",
      iconBg: "from-amber-500/15 to-amber-600/5",
      hoverBorder: "hover:border-amber-500/25",
    },
  ];

  // Auth guard (client-side in addition to middleware)
  useEffect(() => {
    if (isLoaded && !isSignedIn) router.replace("/");
  }, [isLoaded, isSignedIn, router]);

  if (!isLoaded || !isSignedIn) return null;

  // Whether input should be disabled
  const inputDisabled = sending || isBlocked || dailyLimitReached;

  return (
    <DashboardLayout>
      <div className="flex flex-col h-screen w-full overflow-hidden relative">
        <MeshBackground />

        {/* ── Top Header ── */}
        <header className="relative z-20 flex items-center justify-between px-5 sm:px-8 h-14 border-b border-white/[0.04]">
          <div className="flex items-center gap-3 group cursor-default">
            {/* Logo mark */}
            <div className="relative w-8 h-8 rounded-[10px] flex items-center justify-center overflow-hidden"
              style={{
                background: "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(139,92,246,0.08))",
                border: "1px solid rgba(139,92,246,0.2)",
                boxShadow: "0 2px 12px rgba(124,58,237,0.15), inset 0 1px 1px rgba(255,255,255,0.1)",
              }}
            >
              <Sparkles className="h-4 w-4 text-violet-400" />
              {/* Shine */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-white/90 font-bold text-[15px] tracking-tight">Smartfy AI</span>
              <span className="text-[9px] font-semibold text-violet-400/60 px-1.5 py-[2px] rounded-md bg-violet-500/[0.08] border border-violet-500/10 tracking-wider uppercase">
                beta
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <UsageIndicator />
          </div>
        </header>

        {/* ── Blocked Banner ── */}
        <AnimatePresence>
          {isBlocked && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="relative z-20 px-5 sm:px-8"
            >
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl mt-2 border border-red-500/20"
                style={{ background: "linear-gradient(135deg, rgba(239,68,68,0.1), rgba(239,68,68,0.03))" }}
              >
                <Lock className="h-5 w-5 text-red-400 flex-shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold text-red-400">تم إغلاق هذه المحادثة</p>
                  <p className="text-[11px] text-red-400/60">بسبب استخدام ألفاظ غير لائقة. يمكنك إنشاء محادثة جديدة من القائمة الجانبية.</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Daily Limit Banner ── */}
        <AnimatePresence>
          {dailyLimitReached && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="relative z-20 px-5 sm:px-8"
            >
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl mt-2 border border-amber-500/20"
                style={{ background: "linear-gradient(135deg, rgba(245,158,11,0.1), rgba(245,158,11,0.03))" }}
              >
                <AlertTriangle className="h-5 w-5 text-amber-400 flex-shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold text-amber-400">لقد استنفذت عدد الرسائل اليومية (10 رسائل)</p>
                  <p className="text-[11px] text-amber-400/60">قم بالترقية للحصول على رسائل غير محدودة. يتم تجديد الرسائل يومياً.</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main Content ── */}
        <div className="flex-1 overflow-hidden relative flex flex-col z-10">
          {/* ── Messages ── */}
          <div
            ref={scrollContainerRef}
            className="flex-1 relative overflow-y-auto custom-scrollbar px-4 sm:px-6 lg:px-8 py-6 flex flex-col"
          >
            <div className="max-w-3xl mx-auto w-full space-y-5 pb-36">
              {messages.length === 0 ? (
                /* ═══ EMPTY STATE ═══ */
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8 }}
                  className="flex flex-col items-center justify-center py-6 sm:py-12"
                >
                  {/* Logo */}
                  <motion.div
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.6, type: "spring", bounce: 0.4 }}
                    className="relative mb-8"
                  >
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center relative overflow-hidden"
                      style={{
                        background: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(139,92,246,0.05))",
                        border: "1px solid rgba(139,92,246,0.15)",
                        boxShadow: "0 8px 32px rgba(124,58,237,0.15), inset 0 1px 2px rgba(255,255,255,0.1)",
                      }}
                    >
                      <Sparkles className="h-7 w-7 text-violet-400" />
                      <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/5" />
                    </div>
                    {/* Glow */}
                    <div className="absolute -inset-4 rounded-3xl opacity-40" style={{
                      background: "radial-gradient(circle, rgba(124,58,237,0.3), transparent 70%)",
                      filter: "blur(16px)",
                      animation: "breathe 4s ease-in-out infinite",
                    }} />
                  </motion.div>

                  {/* Greeting */}
                  <motion.h1
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15, duration: 0.6 }}
                    className="text-[28px] sm:text-[36px] font-extrabold mb-3 text-center tracking-tight relative"
                  >
                    <span className="text-transparent bg-clip-text bg-gradient-to-b from-white via-white/85 to-white/30">
                      كيف أقدر أساعدك اليوم؟
                    </span>
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25, duration: 0.6 }}
                    className="text-white/30 mb-12 text-[14px] sm:text-[15px] text-center max-w-[480px] leading-relaxed font-medium"
                  >
                    مساعدك الذكي في التسويق، كتابة المحتوى، وبناء الاستراتيجيات
                  </motion.p>

                  {/* ── Cards ── */}
                  <div className="grid sm:grid-cols-3 gap-3 w-full max-w-3xl px-2">
                    {cards.map((card, idx) => (
                      <motion.button
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: 0.3 + idx * 0.08,
                          duration: 0.5,
                          type: "spring",
                          bounce: 0.2,
                        }}
                        onClick={() => sendMessage(card.prompt)}
                        disabled={inputDisabled}
                        className={`group relative overflow-hidden rounded-2xl p-5 text-right transition-all duration-500 ease-out hover:-translate-y-1 ${card.hoverBorder} flex flex-col h-full min-h-[150px]`}
                        style={{
                          background: "linear-gradient(145deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)",
                          border: "1px solid rgba(255,255,255,0.05)",
                          boxShadow: "0 4px 24px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)",
                        }}
                      >
                        {/* Hover gradient overlay */}
                        <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-700`} />

                        {/* Shine on hover */}
                        <div className="absolute top-0 left-0 w-full h-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none overflow-hidden rounded-2xl">
                          <div className="absolute -top-[1px] left-[10%] right-[10%] h-[1px] bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                        </div>

                        {/* Icon */}
                        <div
                          className={`relative z-10 p-2.5 rounded-xl bg-gradient-to-br ${card.iconBg} border border-white/[0.04] w-fit mb-4 transition-all duration-500 group-hover:scale-110 group-hover:rotate-2 text-white/60 group-hover:text-white/90`}
                          style={{ boxShadow: "inset 0 1px 1px rgba(255,255,255,0.08)" }}
                        >
                          {card.icon}
                        </div>

                        {/* Text */}
                        <h3 className="relative z-10 text-[14px] font-bold text-white/80 mb-1.5 tracking-tight group-hover:text-white transition-colors duration-300">
                          {card.title}
                        </h3>
                        <p className="relative z-10 text-[11.5px] text-white/30 leading-relaxed font-medium group-hover:text-white/45 transition-colors duration-300">
                          {card.desc}
                        </p>
                      </motion.button>
                    ))}
                  </div>

                  {/* ── Quick Chips ── */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6, duration: 0.5 }}
                    className="flex flex-wrap items-center justify-center gap-2 mt-10 w-full max-w-3xl"
                  >
                    {["اكتب لي بوست إنستقرام ✍️", "استراتيجية email marketing 📧", "أفكار محتوى لأسبوع 💡", "كيف أزيد متابعيني؟ 📈"].map(
                      (chip, idx) => (
                        <motion.button
                          key={chip}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.65 + idx * 0.05, type: "spring", bounce: 0.3 }}
                          onClick={() => sendMessage(chip.replace(/\s[✍📧💡📈].*/, ""))}
                          disabled={inputDisabled}
                          className="px-4 py-2 rounded-full text-[11.5px] font-medium text-white/35 border border-white/[0.04] hover:bg-white/[0.04] hover:text-white/60 hover:border-white/[0.08] transition-all duration-300 hover:-translate-y-[1px]"
                          style={{ background: "rgba(255,255,255,0.015)" }}
                        >
                          {chip}
                        </motion.button>
                      )
                    )}
                  </motion.div>
                </motion.div>
              ) : (
                /* ═══ MESSAGES ═══ */
                <>
                  {messages.map((msg, msgIdx) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: msgIdx === messages.length - 1 ? 0.05 : 0, type: "spring", bounce: 0.2 }}
                      className={`flex gap-3 w-full ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {/* AI Avatar */}
                      {msg.role === "ai" && (
                        <div className="relative w-8 h-8 mt-1 flex-shrink-0">
                          <div
                            className="relative w-full h-full rounded-xl flex items-center justify-center overflow-hidden"
                            style={{
                              background: "linear-gradient(135deg, rgba(124,58,237,0.25), rgba(139,92,246,0.1))",
                              border: "1px solid rgba(139,92,246,0.2)",
                              boxShadow: "0 2px 12px rgba(124,58,237,0.15), inset 0 1px 1px rgba(255,255,255,0.1)",
                            }}
                          >
                            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                          </div>
                        </div>
                      )}

                      {/* Message Bubble */}
                      <div className={`group relative max-w-[82%] sm:max-w-[72%] ${msg.role === "user" ? "" : ""}`}>
                        {msg.role === "ai" ? (
                          <div className="space-y-1">
                            {/* AI Response */}
                            <div
                              className="rounded-2xl rounded-tl-md px-5 py-4 relative overflow-hidden"
                              style={{
                                background: "linear-gradient(145deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0.01) 100%)",
                                border: "1px solid rgba(255,255,255,0.05)",
                                boxShadow: "0 4px 24px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.05)",
                              }}
                            >
                              {/* Subtle top highlight */}
                              <div className="absolute top-0 left-4 right-4 h-[1px] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
                              <StreamingMessage content={msg.content} isStreaming={msg.isStreaming} speed={8} />
                            </div>

                            {/* Action bar */}
                            <AnimatePresence>
                              {!msg.isStreaming && (
                                <motion.div
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: 0.4, duration: 0.3 }}
                                  className="flex items-center gap-1 pt-1 pl-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                                >
                                  {/* Copy */}
                                  <button
                                    onClick={() => copyMessage(msg.id, msg.content)}
                                    className="flex items-center gap-1 text-white/25 hover:text-white/60 transition-all p-1.5 rounded-lg hover:bg-white/[0.04]"
                                  >
                                    {copiedMessageId === msg.id ? (
                                      <svg className="h-3.5 w-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                    <span className="text-[10px] font-medium">
                                      {copiedMessageId === msg.id ? "تم!" : "نسخ"}
                                    </span>
                                  </button>

                                  <div className="w-[1px] h-3 bg-white/[0.06] mx-0.5" />

                                  {/* Like */}
                                  <button
                                    onClick={() => toggleFeedback(msg.id, "like")}
                                    className={`transition-all p-1.5 rounded-lg ${messageFeedback[msg.id] === "like"
                                      ? "text-emerald-400 bg-emerald-400/10"
                                      : "text-white/25 hover:text-emerald-400/70 hover:bg-white/[0.04]"
                                      }`}
                                  >
                                    <ThumbsUp className="h-3.5 w-3.5" />
                                  </button>

                                  {/* Dislike */}
                                  <button
                                    onClick={() => toggleFeedback(msg.id, "dislike")}
                                    className={`transition-all p-1.5 rounded-lg ${messageFeedback[msg.id] === "dislike"
                                      ? "text-red-400 bg-red-400/10"
                                      : "text-white/25 hover:text-red-400/70 hover:bg-white/[0.04]"
                                      }`}
                                  >
                                    <ThumbsDown className="h-3.5 w-3.5" />
                                  </button>

                                  <span className="text-[9px] text-white/15 font-medium ml-auto mr-1">{formatTime(msg.timestamp)}</span>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        ) : (
                          /* User Message */
                          <div>
                            <div
                              className="rounded-2xl rounded-tr-md px-5 py-3.5 relative overflow-hidden"
                              style={{
                                background: "linear-gradient(135deg, rgba(124,58,237,0.12) 0%, rgba(124,58,237,0.05) 100%)",
                                border: "1px solid rgba(124,58,237,0.15)",
                                boxShadow: "0 4px 20px rgba(124,58,237,0.08), inset 0 1px 0 rgba(255,255,255,0.05)",
                              }}
                            >
                              <div className="absolute top-0 left-4 right-4 h-[1px] bg-gradient-to-r from-transparent via-violet-400/10 to-transparent" />
                              <p className="text-[14px] leading-relaxed font-medium text-white/85">{msg.content}</p>
                            </div>
                            <div className="flex justify-end mt-1 pr-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <span className="text-[9px] text-white/15 font-medium">{formatTime(msg.timestamp)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}

                  {/* ══════ THINKING CARD ══════ */}
                  <AnimatePresence>
                    {isTyping && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.92, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, y: -8 }}
                        transition={{ duration: 0.5, type: "spring", bounce: 0.25 }}
                        className="flex gap-3 w-full justify-start"
                      >
                        {/* AI Avatar with pulse */}
                        <div className="relative w-8 h-8 mt-1 flex-shrink-0">
                          <div
                            className="relative w-full h-full rounded-xl flex items-center justify-center overflow-hidden"
                            style={{
                              background: "linear-gradient(135deg, rgba(124,58,237,0.25), rgba(139,92,246,0.1))",
                              border: "1px solid rgba(139,92,246,0.2)",
                              boxShadow: "0 2px 12px rgba(124,58,237,0.15), inset 0 1px 1px rgba(255,255,255,0.1)",
                            }}
                          >
                            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                          </div>
                          <div
                            className="absolute inset-0 rounded-xl border border-violet-400/20"
                            style={{ animation: "agent-pulse-ring 2s ease-in-out infinite" }}
                          />
                        </div>

                        <AgentThinkingCard />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Scroll to bottom button */}
          <AnimatePresence>
            {showScrollBtn && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 10 }}
                onClick={scrollToBottom}
                className="absolute bottom-40 left-1/2 -translate-x-1/2 z-30 w-8 h-8 rounded-full flex items-center justify-center transition-all hover:scale-110"
                style={{
                  background: "rgba(124,58,237,0.2)",
                  border: "1px solid rgba(139,92,246,0.2)",
                  backdropFilter: "blur(12px)",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
                }}
              >
                <ArrowDown className="h-4 w-4 text-violet-400" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* ── Input Area ── */}
        <div className="relative z-20 px-4 sm:px-8 pb-5 pt-2">
          {/* Top fade */}
          <div className="absolute inset-x-0 -top-20 h-20 bg-gradient-to-t from-[#07060B] to-transparent pointer-events-none" />

          <div className="max-w-3xl mx-auto w-full relative">
            {/* Image preview */}
            <AnimatePresence>
              {imagePreviewUrl && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="mb-2 relative inline-block"
                >
                  <div className="relative rounded-xl overflow-hidden border border-white/10" style={{ maxWidth: 160 }}>
                    <img src={imagePreviewUrl} alt="Preview" className="w-full h-auto max-h-24 object-cover" />
                    <button
                      onClick={clearImage}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80 transition-colors"
                    >
                      <X className="h-3.5 w-3.5 text-white" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input glow (visible on focus) */}
            <div
              className="absolute -inset-1 rounded-[2rem] pointer-events-none transition-opacity duration-700"
              style={{
                opacity: inputFocused ? 1 : 0,
                backgroundImage: "linear-gradient(135deg, rgba(124,58,237,0.08), rgba(6,182,212,0.04), rgba(124,58,237,0.06))",
                backgroundSize: "200% 200%",
                animation: "input-aurora 6s ease-in-out infinite",
                filter: "blur(16px)",
              }}
            />

            {/* Main input container */}
            <div
              className={`relative overflow-hidden rounded-[1.75rem] p-[1px] transition-all duration-500 ${inputDisabled ? "opacity-50 pointer-events-none" : ""}`}
              style={{
                backgroundImage: inputFocused
                  ? "linear-gradient(135deg, rgba(124,58,237,0.2), rgba(255,255,255,0.06), rgba(124,58,237,0.15))"
                  : "linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
                backgroundSize: "200% 200%",
                animation: inputFocused ? "gradient-x 4s ease infinite" : "none",
              }}
            >
              <div
                className="relative flex items-center gap-2 rounded-[calc(1.75rem-1px)] p-2 transition-all duration-500"
                style={{
                  background: inputFocused
                    ? "linear-gradient(145deg, rgba(18,16,28,0.97), rgba(12,10,18,0.98))"
                    : "linear-gradient(145deg, rgba(15,14,22,0.95), rgba(10,9,16,0.95))",
                  backdropFilter: "blur(20px)",
                  boxShadow: inputFocused
                    ? "0 20px 60px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.04)"
                    : "0 8px 32px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.03)",
                }}
              >
                {/* Image upload button */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={inputDisabled}
                  className="p-2.5 rounded-xl text-white/25 hover:text-white/50 hover:bg-white/[0.04] transition-all flex-shrink-0"
                  title="رفع صورة"
                >
                  <ImagePlus className="h-[18px] w-[18px]" />
                </button>

                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    handleTextareaInput();
                  }}
                  onKeyDown={handleKeyDown}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder={isBlocked ? "تم إغلاق هذه المحادثة" : dailyLimitReached ? "لقد استنفذت عدد الرسائل اليومية" : "اسأل Smartfy AI أي سؤال..."}
                  rows={1}
                  dir="auto"
                  disabled={inputDisabled}
                  className="flex-1 bg-transparent text-[14px] font-medium text-white/85 placeholder-white/20 resize-none outline-none max-h-40 min-h-[44px] py-3 px-3 leading-relaxed disabled:cursor-not-allowed"
                />

                <div className="flex items-center gap-1 pr-1.5">
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    onClick={() => sendMessage(input)}
                    disabled={(!input.trim() && !selectedImage) || inputDisabled}
                    className="relative p-3 rounded-2xl transition-all duration-400 flex-shrink-0 flex items-center justify-center overflow-hidden"
                    style={{
                      background: (input.trim() || selectedImage)
                        ? "linear-gradient(135deg, #7C3AED, #6D28D9)"
                        : "rgba(255,255,255,0.03)",
                      border: (input.trim() || selectedImage)
                        ? "1px solid rgba(139,92,246,0.3)"
                        : "1px solid rgba(255,255,255,0.04)",
                      boxShadow: (input.trim() || selectedImage)
                        ? "0 4px 20px rgba(124,58,237,0.35), inset 0 1px 1px rgba(255,255,255,0.15)"
                        : "none",
                      opacity: (!input.trim() && !selectedImage) && !sending ? 0.5 : 1,
                    }}
                  >
                    {(input.trim() || selectedImage) && (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-white/5 pointer-events-none" />
                    )}
                    <Send className={`h-[16px] w-[16px] relative z-10 transition-colors ${(input.trim() || selectedImage) ? "text-white" : "text-white/30"}`} />
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Footer text */}
            <div className="flex items-center justify-between mt-2.5 px-4">
              <p className="text-[10px] font-medium text-white/15">
                Smartfy AI يمكن أن يخطئ. تحقق من المعلومات المهمة.
              </p>
              <p className="text-[10px] font-medium text-white/15 hidden sm:block">
                Enter للإرسال · Shift+Enter لسطر جديد
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

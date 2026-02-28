"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/nextjs";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { getUserUsage } from "@/lib/api";
import { Sparkles, Clock, X, AlertCircle } from "lucide-react";

export default function UsageIndicator() {
    const { getToken } = useAuth();
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [timeLeft, setTimeLeft] = useState("");

    const tokenQuery = useQuery({
        queryKey: ["chat-token"],
        queryFn: async () => await getToken({ skipCache: true }),
        staleTime: 2 * 60 * 1000,
    });
    const token = tokenQuery.data ?? null;

    const { data: usage, isLoading } = useQuery({
        queryKey: ["user-usage", token],
        queryFn: () => getUserUsage(token!),
        enabled: !!token,
        refetchInterval: 60 * 1000,
    });

    // Calculate time remaining until reset
    useEffect(() => {
        if (!usage?.resetsAt) return;

        const updateTimeLeft = () => {
            const resetDate = new Date(usage.resetsAt);
            const now = new Date();
            const diffMs = resetDate.getTime() - now.getTime();

            if (diffMs <= 0) {
                setTimeLeft("الآن");
                return;
            }

            const hours = Math.floor(diffMs / (1000 * 60 * 60));
            const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

            if (hours > 0) {
                setTimeLeft(`بعد ${hours} ساعة و ${minutes} دقيقة`);
            } else {
                setTimeLeft(`بعد ${minutes} دقيقة`);
            }
        };

        updateTimeLeft();
        const interval = setInterval(updateTimeLeft, 60000); // update every minute
        return () => clearInterval(interval);
    }, [usage?.resetsAt]);

    // Close popup if clicked outside
    useEffect(() => {
        const handleDocumentClick = () => setIsOpen(false);
        if (isOpen) {
            document.addEventListener("click", handleDocumentClick);
        }
        return () => document.removeEventListener("click", handleDocumentClick);
    }, [isOpen]);

    // Calculate logic
    const isFree = usage?.plan === "free";
    const limit = usage?.messages?.limit ?? 0;
    const count = usage?.messages?.count ?? 0;
    const remaining = Math.max(0, limit - count);
    const percentage = limit > 0 ? (remaining / limit) * 100 : 0;

    // Determine indicator color
    let colorClass = "emerald";
    if (percentage <= 30 && percentage > 0) colorClass = "yellow";
    if (percentage === 0) colorClass = "red";

    const colorVariants: Record<string, string> = {
        emerald: "bg-emerald-500/[0.06] border-emerald-500/10 text-emerald-400 font-semibold",
        yellow: "bg-yellow-500/[0.06] border-yellow-500/20 text-yellow-400 font-semibold",
        red: "bg-red-500/[0.06] border-red-500/20 text-red-400 font-bold",
    };

    const pulseVariants: Record<string, string> = {
        emerald: "bg-emerald-400",
        yellow: "bg-yellow-400 animate-pulse",
        red: "bg-red-400 animate-bounce",
    };

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsOpen(!isOpen);
    };

    if (isLoading || !usage) {
        return (
            <div className="w-16 h-6 rounded-full bg-white/5 animate-pulse" />
        );
    }

    return (
        <div className="relative z-50 ml-auto" onClick={(e) => e.stopPropagation()}>
            <button
                onClick={handleClick}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all hover:scale-105 active:scale-95 cursor-pointer ${colorVariants[colorClass]}`}
            >
                <div className={`w-[6px] h-[6px] rounded-full ${pulseVariants[colorClass]}`} style={{ animation: "status-pulse 2s ease-in-out infinite" }} />
                <div className="flex items-center gap-1.5 direction-rtl">
                    <span className="text-[11px] tracking-wide mt-0.5">
                        {isFree ? `${remaining}/${limit}` : "∞"}
                    </span>
                    <span className="text-[11px] opacity-80 tracking-wide mt-0.5">رسائل</span>
                </div>
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 5 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="absolute top-10 md:top-full left-0 md:-left-8 mt-2 w-72 rounded-[20px] shadow-2xl overflow-hidden glass border border-white/10"
                        style={{
                            backdropFilter: "blur(40px)",
                            background: "linear-gradient(180deg, rgba(20,20,20,0.85) 0%, rgba(10,10,10,0.95) 100%)"
                        }}
                    >
                        {/* Header / Image Area equivalent */}
                        <div className="relative h-28 bg-gradient-to-tr from-violet-600/30 via-fuchsia-600/20 to-transparent flex items-center justify-center p-6 overflow-hidden">
                            {/* Pattern overlay */}
                            <div className="absolute inset-0 opacity-20 mix-blend-overlay" style={{ backgroundImage: "url('data:image/svg+xml,%3Csvg width=\\'60\\' height=\\'60\\' viewBox=\\'0 0 60 60\\' xmlns=\\'http://www.w3.org/2000/svg\\'%3E%3Cg fill=\\'none\\' fill-rule=\\'evenodd\\'%3E%3Cg fill=\\'%23ffffff\\' fill-opacity=\\'1\\'%3E%3Cpath d=\\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')" }} />

                            <div className="relative z-10 flex flex-col items-center gap-1 text-center">
                                <h4 className="text-white font-bold text-lg drop-shadow-md">
                                    {isFree ? "الخطة المجانية" : "الخطة الاحترافية"}
                                </h4>
                                {percentage === 0 ? (
                                    <span className="text-xs text-red-300 flex items-center gap-1 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20">
                                        <AlertCircle className="w-3 h-3" />
                                        لقد وصلت للحد الأقصى
                                    </span>
                                ) : (
                                    <span className="text-xs text-white/70">تحدث مع الخبير الذكي اليوم</span>
                                )}
                            </div>

                            <button
                                onClick={() => setIsOpen(false)}
                                className="absolute top-3 inset-x-auto left-4 p-1.5 rounded-full bg-black/20 text-white/60 hover:text-white hover:bg-black/40 transition-colors"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Footer / Info area */}
                        <div className="p-4 relative">
                            <div className="flex flex-col gap-4">

                                {isFree ? (
                                    <>
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-white/70">الرسائل المتبقية</span>
                                            <span className={`font-bold ${remaining === 0 ? "text-red-400" : "text-white"}`}>
                                                {remaining} من {limit}
                                            </span>
                                        </div>

                                        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${percentage}%` }}
                                                transition={{ duration: 1, ease: "easeOut" }}
                                                className={`h-full rounded-full ${percentage > 30 ? "bg-emerald-400" : percentage > 0 ? "bg-yellow-400" : "bg-red-400"}`}
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="text-white/70">استخدام غير محدود</span>
                                        <span className="font-bold text-emerald-400">∞</span>
                                    </div>
                                )}

                                {/* Reset Notice */}
                                {isFree && percentage === 0 && (
                                    <div className="bg-white/5 border border-white/10 p-2.5 rounded-xl flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-violet-400 flex-shrink-0" />
                                        <p className="text-[11px] text-white/80 leading-snug">
                                            سيتم تجديد رصيد الرسائل <span className="font-semibold text-violet-300">{timeLeft}</span>
                                        </p>
                                    </div>
                                )}

                                <div className="pt-2">
                                    <button
                                        onClick={() => {
                                            setIsOpen(false);
                                            router.push("/#pricing");
                                        }}
                                        className="w-full relative group overflow-hidden rounded-xl bg-violet-600 hover:bg-violet-500 transition-all shadow-[0_0_20px_rgba(124,58,237,0.3)] hover:shadow-[0_0_25px_rgba(124,58,237,0.5)] border border-violet-500/50"
                                    >
                                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-shimmer" />
                                        <div className="px-4 py-3 flex items-center justify-center gap-2">
                                            <Sparkles className="w-4 h-4 text-white" />
                                            <span className="text-sm font-semibold text-white tracking-wide">ترقية للحصول على رسائل غير محدودة</span>
                                        </div>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    MessageSquarePlus,
    LayoutDashboard,
    Settings,
    HelpCircle,
    History,
    Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

const sidebarLinks = [
    { icon: LayoutDashboard, label: "Overview", href: "/dashboard" },
    { icon: History, label: "History", href: "/history" },
    { icon: Settings, label: "Settings", href: "/settings" },
    { icon: HelpCircle, label: "Help & Support", href: "/help" },
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <div className="h-full w-[260px] bg-[#08070c]/60 backdrop-blur-[60px] backdrop-saturate-150 border-r border-white/[0.04] flex flex-col relative overflow-hidden">
            {/* ── Ambient Glows ── */}
            <div className="pointer-events-none absolute -top-20 -left-20 w-52 h-52 rounded-full bg-violet-600/[0.06] blur-[80px]" />
            <div className="pointer-events-none absolute bottom-20 right-0 w-36 h-36 rounded-full bg-fuchsia-600/[0.04] blur-[60px]" />

            {/* ── Logo ── */}
            <div className="p-5 flex items-center gap-2.5 relative z-10">
                <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-violet-600 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.35),inset_0_1px_1px_rgba(255,255,255,0.2)]">
                    <Sparkles className="w-4 h-4 text-white" />
                    <div className="absolute inset-0 rounded-xl bg-gradient-to-t from-transparent to-white/10" />
                </div>
                <span className="font-bold text-lg tracking-tight bg-gradient-to-b from-white via-white/90 to-white/50 bg-clip-text text-transparent">
                    Smartfy AI
                </span>
            </div>

            {/* ── New Chat Button ── */}
            <div className="px-4 mb-6 relative z-10">
                <Link
                    href="/chat"
                    className="group relative flex items-center gap-2 w-full font-semibold text-[13.5px] text-white px-4 py-3.5 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-[0_0_30px_rgba(139,92,246,0.3)] active:scale-[0.98]"
                >
                    {/* Gradient background */}
                    <div className="absolute inset-0 bg-gradient-to-r from-violet-600/90 via-fuchsia-600/80 to-violet-600/90" />
                    {/* Glass highlight */}
                    <div className="absolute inset-[1px] rounded-[15px] bg-gradient-to-b from-white/15 to-transparent pointer-events-none" />
                    {/* Glow on hover */}
                    <div className="absolute inset-0 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-violet-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    {/* Content */}
                    <MessageSquarePlus className="w-5 h-5 relative z-10 group-hover:scale-110 transition-transform duration-300 drop-shadow-sm" />
                    <span className="relative z-10 tracking-wide">New Chat</span>
                </Link>
            </div>

            {/* ── Navigation Links ── */}
            <nav className="flex-1 px-3 space-y-1 relative z-10">
                {sidebarLinks.map((link) => {
                    const isActive = pathname === link.href;
                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "group flex items-center gap-3 px-4 py-3 rounded-xl text-[13px] font-medium transition-all duration-300 relative",
                                isActive
                                    ? "bg-white/[0.07] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_2px_8px_rgba(0,0,0,0.25)] border border-white/[0.06]"
                                    : "text-white/40 hover:text-white/75 hover:bg-white/[0.03] border border-transparent"
                            )}
                        >
                            <div className={cn(
                                "w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-200",
                                isActive ? "bg-violet-500/15" : "bg-white/[0.03] group-hover:bg-white/[0.06]"
                            )}>
                                <link.icon className={cn(
                                    "w-4 h-4 transition-colors",
                                    isActive ? "text-violet-400" : "text-white/30 group-hover:text-white/60"
                                )} />
                            </div>
                            {link.label}
                            {isActive && (
                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.6)]" />
                            )}
                        </Link>
                    );
                })}
            </nav>

            {/* ── Footer Card ── */}
            <div className="p-4 relative z-10">
                <div className="relative bg-white/[0.02] rounded-2xl p-5 border border-white/[0.04] overflow-hidden">
                    {/* Subtle glow */}
                    <div className="pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full bg-violet-500/[0.06] blur-[40px]" />

                    <h4 className="text-[13px] font-semibold text-white/90 mb-1 relative z-10">Pro Plan</h4>
                    <p className="text-[11px] text-white/30 font-medium mb-3 relative z-10">You have 50 credits left</p>

                    {/* Progress bar */}
                    <div className="h-1.5 w-full bg-white/[0.04] rounded-full overflow-hidden relative z-10">
                        <div className="h-full w-[70%] rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-[0_0_10px_rgba(139,92,246,0.4)] relative">
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-md" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { UserButton } from "@clerk/nextjs";
import { Separator } from "@/components/ui/separator";
import { useTheme } from "next-themes";
import { Sun, Moon, Sparkles } from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setMounted(true);
    }, []);

    return (
        <SidebarProvider>
            <AppSidebar />
            <SidebarInset>
                {/* ═══════════════════════════════════════════════════════
                    TOP HEADER — Liquid Glass Bar
                ═══════════════════════════════════════════════════════ */}
                <header className="flex h-14 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12 border-b border-white/[0.03] bg-[#08070c]/40 backdrop-blur-[40px] backdrop-saturate-150 sticky top-0 z-10 px-4 relative overflow-hidden">
                    {/* Subtle top line glow */}
                    <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />
                    {/* Noise texture */}
                    <div className="absolute inset-0 opacity-[0.015] bg-[url('data:image/svg+xml,%3Csvg viewBox=%270 0 512 512%27 xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.65%27 numOctaves=%274%27 stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E')] pointer-events-none" />

                    <div className="flex items-center gap-2 relative z-10">
                        <SidebarTrigger className="-ml-1 opacity-50 hover:opacity-100 transition-all duration-200 hover:bg-white/[0.04] rounded-lg p-1.5" />
                    </div>

                    <div className="ml-auto flex items-center gap-3 relative z-10">
                        {/* ── Upgrade Button — Holographic ── */}
                        <button
                            onClick={() => router.push("/#pricing")}
                            className="group relative px-5 py-2 rounded-full text-[12px] font-bold text-white transition-all duration-300 hover:scale-[1.03] active:scale-[0.97] overflow-hidden"
                        >
                            {/* Animated gradient background */}
                            <div className="absolute inset-0 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-violet-600 bg-[length:200%_auto] animate-[gradient-x_3s_linear_infinite]" />
                            {/* Glass overlay */}
                            <div className="absolute inset-[1px] rounded-full bg-gradient-to-b from-white/15 to-transparent pointer-events-none" />
                            {/* Glow */}
                            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-violet-600 blur-lg" />
                            {/* Content */}
                            <span className="relative flex items-center gap-1.5 drop-shadow-sm z-10">
                                <Sparkles className="h-3 w-3 text-fuchsia-200 animate-pulse" />
                                Upgrade
                            </span>
                        </button>
                    </div>
                </header>

                {/* ═══════════════════════════════════════════════════════
                    MAIN CONTENT
                ═══════════════════════════════════════════════════════ */}
                <main className="flex flex-1 min-h-0 flex-col gap-4 p-0 relative overflow-hidden">
                    {children}
                </main>
            </SidebarInset>
        </SidebarProvider>
    );
}

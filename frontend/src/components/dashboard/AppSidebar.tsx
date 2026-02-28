"use client";

import { useState, useEffect, useRef } from "react";
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarFooter,
} from "@/components/ui/sidebar";
import {
    MessageSquarePlus,
    Settings,
    History,
    Sparkles,
    LogOut,
    MessageSquare,
    Sun,
    Moon,
    Bell,
    BellOff,
    Globe,
    X,
    ChevronRight,
    Edit3,
    Camera,
    Trash2,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useParams, useRouter } from "next/navigation";
import { useClerk, useAuth, useUser } from "@clerk/nextjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listConversations, fetchMe, updateMe, deleteAllConversations } from "@/lib/api";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Check } from "lucide-react";

/** Generate a deterministic user ID */
function generateUserId(name: string, clerkId: string): string {
    const specials = ["#", "!", "@", "$", "%", "^", "&", "*"];
    const chars = clerkId.slice(-3).split("").map((c) => specials[c.charCodeAt(0) % specials.length]);
    return (name?.split(" ")[0] || "User") + chars.join("");
}

const ALL_LANGUAGES = [
    { code: "ar", label: "العربية", flag: "🇸🇦" },
    { code: "en", label: "English", flag: "🇺🇸" },
    { code: "fr", label: "Français", flag: "🇫🇷" },
];

export function AppSidebar() {
    const { t, i18n } = useTranslation();
    const pathname = usePathname();
    const params = useParams<{ chatId?: string }>();
    const router = useRouter();
    const { getToken, userId } = useAuth();

    const isClerkEnabled = typeof process !== 'undefined' && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    if (!isClerkEnabled) {
        return null;
    }
    const { signOut } = useClerk();
    const { user } = useUser();
    const { theme, setTheme } = useTheme();

    const [settingsOpen, setSettingsOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [notifications, setNotifications] = useState(true);
    const [selectedLang, setSelectedLang] = useState(i18n.language?.substring(0, 2) || "en");
    const [langDropdownOpen, setLangDropdownOpen] = useState(false);
    const settingsRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);

    useEffect(() => {
        if (i18n.language) setSelectedLang(i18n.language.substring(0, 2));
    }, [i18n.language]);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
                setSettingsOpen(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const tokenQuery = useQuery({
        queryKey: ["sidebar-token"],
        queryFn: async () => await getToken({ skipCache: true }),
        staleTime: 2 * 60 * 1000,
        refetchInterval: 1 * 60 * 1000,
    });
    const token = tokenQuery.data ?? null;

    const queryClient = useQueryClient();

    const { data: conversations = [], isLoading } = useQuery({
        queryKey: ["conversations", token],
        queryFn: () => listConversations(token!),
        enabled: !!token,
        staleTime: 5 * 60 * 1000,
    });

    const { data: dbProfile, refetch: refetchProfile } = useQuery({
        queryKey: ["user-profile", token],
        queryFn: () => fetchMe(token!),
        enabled: !!token && profileOpen,
        staleTime: 5 * 60 * 1000,
    });

    const displayName = dbProfile?.name || user?.fullName || user?.firstName || "المستخدم";
    const initials = displayName.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
    const autoUserId = userId ? generateUserId(displayName, userId) : null;
    const avatarUrl = user?.imageUrl;

    const handleLanguageChange = (langCode: string) => {
        i18n.changeLanguage(langCode);
        setSelectedLang(langCode);
        setLangDropdownOpen(false);
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;
        setIsUploading(true);
        try {
            await user.setProfileImage({ file });
            toast.success("Profile image updated successfully");
            if (token) refetchProfile();
        } catch (error) {
            console.error("Failed to upload image:", error);
            toast.error(t("profile.uploadError", "Failed to update profile image."));
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [editForm, setEditForm] = useState({ name: "", tone: "", phone: "", marketingTypes: [] as string[] });
    const [isDeletingConversations, setIsDeletingConversations] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    useEffect(() => {
        if (dbProfile && profileOpen && !isEditingProfile) {
            setEditForm({
                name: dbProfile.name || displayName || "",
                tone: dbProfile.tone || "",
                phone: dbProfile.phone || "",
                marketingTypes: dbProfile.marketingTypes || [],
            });
        }
    }, [dbProfile, profileOpen, displayName, isEditingProfile]);

    const handleSaveProfile = async () => {
        if (!token) return;
        setIsSavingProfile(true);
        try {
            await updateMe(token, {
                name: editForm.name,
                tone: editForm.tone,
                phone: editForm.phone,
                marketingTypes: editForm.marketingTypes.length > 0 ? editForm.marketingTypes : undefined,
            });
            toast.success(t("profile.updateSuccess", "Profile updated successfully"));
            setIsEditingProfile(false);
            refetchProfile();
        } catch (error) {
            console.error("Failed to save profile:", error);
            toast.error(t("profile.updateError", "Failed to update profile."));
        } finally {
            setIsSavingProfile(false);
        }
    };

    const toggleEditMode = () => {
        if (isEditingProfile) {
            setIsEditingProfile(false);
            if (dbProfile) {
                setEditForm({
                    name: dbProfile.name || displayName || "",
                    tone: dbProfile.tone || "",
                    phone: dbProfile.phone || "",
                    marketingTypes: dbProfile.marketingTypes || [],
                });
            }
        } else {
            setIsEditingProfile(true);
        }
    };

    const handleDeleteAllConversations = async () => {
        if (!token) return;
        setIsDeletingConversations(true);
        try {
            const result = await deleteAllConversations(token);
            toast.success(`${result.deletedConversations} ${t("chat.deleteSuccess")}`);
            queryClient.invalidateQueries({ queryKey: ["conversations"] });
            setShowDeleteConfirm(false);
            // Redirect to new chat if on a chat page
            if (pathname?.startsWith('/chat/')) {
                router.push('/chat');
            }
        } catch (error) {
            console.error("Failed to delete conversations:", error);
            toast.error(t("chat.deleteError"));
        } finally {
            setIsDeletingConversations(false);
        }
    };

    return (
        <>
            {/* ═══════════════════════════════════════════════════════════════
                SIDEBAR — Liquid Glass Theme
            ═══════════════════════════════════════════════════════════════ */}
            <Sidebar
                collapsible="icon"
                className="border-r border-white/[0.04] bg-[#08070c]/60 backdrop-blur-[60px] backdrop-saturate-150"
            >
                <SidebarContent className="relative overflow-hidden">
                    {/* ── Ambient Glow ── */}
                    <div className="pointer-events-none absolute -top-20 -left-20 w-60 h-60 rounded-full bg-violet-600/[0.07] blur-[100px]" />
                    <div className="pointer-events-none absolute bottom-10 right-0 w-40 h-40 rounded-full bg-fuchsia-600/[0.05] blur-[80px]" />

                    {/* ── Logo ── */}
                    <SidebarGroup>
                        <div className="px-3 py-5 flex items-center gap-2.5">
                            <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-violet-600 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(139,92,246,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)]">
                                <Sparkles className="w-4 h-4 text-white" />
                                <div className="absolute inset-0 rounded-xl bg-gradient-to-t from-transparent to-white/10" />
                            </div>
                            <span className="font-bold text-[17px] tracking-tight bg-gradient-to-b from-white via-white/90 to-white/50 bg-clip-text text-transparent group-data-[collapsible=icon]:hidden">
                                Smartfy AI
                            </span>
                        </div>
                    </SidebarGroup>

                    {/* ── New Chat Button ── */}
                    <SidebarGroup>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    asChild
                                    tooltip="New Chat"
                                    className="relative overflow-hidden bg-gradient-to-r from-violet-600/90 via-fuchsia-600/80 to-violet-600/90 text-white hover:shadow-[0_0_30px_rgba(139,92,246,0.4)] transition-all duration-500 shadow-[0_4px_20px_rgba(139,92,246,0.25),inset_0_1px_1px_rgba(255,255,255,0.15)] rounded-xl group-data-[collapsible=icon]:p-2"
                                >
                                    <Link href="/chat" className="relative z-10">
                                        <MessageSquarePlus className="w-5 h-5 mr-2 group-data-[collapsible=icon]:mr-0 drop-shadow-sm" />
                                        <span className="group-data-[collapsible=icon]:hidden font-semibold text-[13.5px] tracking-wide">New Chat</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroup>

                    {/* ── Recent Chats ── */}
                    <SidebarGroup className="group-data-[collapsible=icon]:hidden flex-1">
                        <SidebarGroupLabel className="text-white/30 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] px-3 mb-1">
                            <History className="w-3.5 h-3.5" />
                            {t("chat.recentChats")}
                        </SidebarGroupLabel>
                        <SidebarGroupContent className="relative">
                            {/* Scrollable fade */}
                            <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#08070c]/80 to-transparent z-10" />
                            <SidebarMenu className="max-h-[calc(100vh-380px)] overflow-y-auto custom-scrollbar pr-1">
                                {isLoading ? (
                                    <div className="px-4 py-4 flex flex-col gap-2.5">
                                        {[...Array(4)].map((_, i) => (
                                            <div key={i} className="h-9 rounded-xl bg-white/[0.03] animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
                                        ))}
                                    </div>
                                ) : conversations.length === 0 ? (
                                    <div className="px-4 py-8 text-center">
                                        <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-white/[0.03] flex items-center justify-center">
                                            <MessageSquare className="w-5 h-5 text-white/20" />
                                        </div>
                                        <p className="text-[12px] text-white/25 font-medium">{t("chat.noChats")}</p>
                                    </div>
                                ) : (
                                    conversations.map((conv, idx) => {
                                        const isActive = params?.chatId === (conv as any).id || params?.chatId === (conv as any)._id;
                                        const convId = (conv as any).id || (conv as any)._id;
                                        const convTitle = (conv as any).title || "محادثة جديدة";
                                        return (
                                            <SidebarMenuItem key={convId}>
                                                <SidebarMenuButton
                                                    asChild
                                                    isActive={isActive}
                                                    tooltip={convTitle}
                                                    className={`group/chat relative rounded-xl transition-all duration-300 ${isActive
                                                        ? "bg-white/[0.08] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_8px_rgba(0,0,0,0.3)] border border-white/[0.06]"
                                                        : "text-white/50 hover:text-white/80 hover:bg-white/[0.04] border border-transparent"
                                                        }`}
                                                >
                                                    <Link href={`/chat/${convId}`}>
                                                        <div className={`relative w-6 h-6 rounded-lg flex items-center justify-center ${isActive ? "bg-violet-500/20" : "bg-white/[0.03]"}`}>
                                                            <MessageSquare className={`w-3.5 h-3.5 ${isActive ? "text-violet-400" : "text-white/30 group-hover/chat:text-white/50"}`} />
                                                        </div>
                                                        <span className="truncate text-[13px] font-medium">{convTitle}</span>
                                                        {isActive && (
                                                            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.6)]" />
                                                        )}
                                                    </Link>
                                                </SidebarMenuButton>
                                            </SidebarMenuItem>
                                        );
                                    })
                                )}
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </SidebarContent>

                {/* ═══════════════════════════════════════════════════════════
                    FOOTER — Profile + Settings
                ═══════════════════════════════════════════════════════════ */}
                <SidebarFooter className="pb-3 pt-2 border-t border-white/[0.04]">
                    {/* Profile Avatar Button */}
                    <button
                        onClick={() => { setProfileOpen(true); if (token) refetchProfile(); }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl hover:bg-white/[0.04] transition-all duration-300 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:justify-center group/profile"
                    >
                        <div className="relative w-9 h-9 rounded-full shrink-0 overflow-hidden ring-2 ring-white/[0.08] group-hover/profile:ring-violet-500/30 transition-all duration-300">
                            {avatarUrl ? (
                                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-white text-sm font-bold shadow-inner">
                                    {initials}
                                </div>
                            )}
                            <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#08070c] shadow-[0_0_6px_rgba(52,211,153,0.5)]" />
                        </div>
                        <div className="flex-1 min-w-0 text-left group-data-[collapsible=icon]:hidden">
                            <p className="text-[13px] font-semibold text-white/90 truncate">{displayName}</p>
                            {autoUserId && (
                                <p className="text-[10px] text-white/20 font-mono truncate">{autoUserId}</p>
                            )}
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-white/20 group-data-[collapsible=icon]:hidden shrink-0 group-hover/profile:text-white/40 transition-colors" />
                    </button>

                    <div className="h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent my-1 mx-3" />

                    {/* ── Settings Panel ── */}
                    <div className="relative" ref={settingsRef}>
                        <AnimatePresence>
                            {settingsOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.96, filter: "blur(4px)" }}
                                    animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                                    exit={{ opacity: 0, y: 10, scale: 0.96, filter: "blur(4px)" }}
                                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                                    className="absolute bottom-full mb-2 left-0 right-0 bg-[#0f0e14]/95 backdrop-blur-[40px] backdrop-saturate-150 border border-white/[0.06] rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.8),0_0_1px_rgba(255,255,255,0.05)] p-1.5 z-50 overflow-hidden"
                                >
                                    {/* Noise overlay */}
                                    <div className="absolute inset-0 opacity-[0.015] bg-[url('data:image/svg+xml,%3Csvg viewBox=%270 0 512 512%27 xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.65%27 numOctaves=%274%27 stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/%3E%3C/svg%3E')] pointer-events-none rounded-2xl" />
                                    {/* Top glow */}
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-px bg-gradient-to-r from-transparent via-violet-400/30 to-transparent" />

                                    <p className="text-[10px] font-bold text-white/20 uppercase tracking-[0.15em] px-3 py-2">{t("chat.settings")}</p>

                                    {/* Theme Toggle */}
                                    <button
                                        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-all duration-200 group/item"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-white/[0.04] flex items-center justify-center group-hover/item:bg-white/[0.08] transition-colors">
                                                {theme === "dark"
                                                    ? <Sun className="h-3.5 w-3.5 text-amber-400" />
                                                    : <Moon className="h-3.5 w-3.5 text-indigo-400" />
                                                }
                                            </div>
                                            <span className="text-[13px] text-white/70 font-medium">{t("chat.appearance")}</span>
                                        </div>
                                        <span className="text-[11px] text-white/30 bg-white/[0.04] px-2.5 py-1 rounded-lg font-medium">
                                            {theme === "dark" ? t("chat.dark") : t("chat.light")}
                                        </span>
                                    </button>

                                    {/* Notifications */}
                                    <button
                                        onClick={() => setNotifications(!notifications)}
                                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-all duration-200 group/item"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-white/[0.04] flex items-center justify-center group-hover/item:bg-white/[0.08] transition-colors">
                                                {notifications
                                                    ? <Bell className="h-3.5 w-3.5 text-emerald-400" />
                                                    : <BellOff className="h-3.5 w-3.5 text-white/30" />
                                                }
                                            </div>
                                            <span className="text-[13px] text-white/70 font-medium">{t("chat.notifications")}</span>
                                        </div>
                                        <div className={`w-9 h-5 rounded-full relative transition-all duration-300 ${notifications ? "bg-violet-500/80 shadow-[0_0_12px_rgba(139,92,246,0.3)]" : "bg-white/[0.08]"}`}>
                                            <div className={`absolute top-[3px] w-3.5 h-3.5 bg-white rounded-full shadow-md transition-all duration-300 ease-[cubic-bezier(0.68,-0.55,0.265,1.55)] ${notifications ? "left-[18px]" : "left-[3px]"}`} />
                                        </div>
                                    </button>

                                    {/* Language */}
                                    <div>
                                        <button
                                            onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                                            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-all duration-200 group/item"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-7 h-7 rounded-lg bg-white/[0.04] flex items-center justify-center group-hover/item:bg-white/[0.08] transition-colors">
                                                    <Globe className="h-3.5 w-3.5 text-blue-400" />
                                                </div>
                                                <span className="text-[13px] text-white/70 font-medium">{t("chat.language")}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[11px] text-white/30 font-medium">
                                                    {ALL_LANGUAGES.find(l => l.code === selectedLang)?.flag} {ALL_LANGUAGES.find(l => l.code === selectedLang)?.label}
                                                </span>
                                                <ChevronRight className={`h-3 w-3 text-white/20 transition-transform duration-300 ${langDropdownOpen ? "rotate-90" : ""}`} />
                                            </div>
                                        </button>
                                        <AnimatePresence>
                                            {langDropdownOpen && (
                                                <motion.div
                                                    initial={{ opacity: 0, height: 0 }}
                                                    animate={{ opacity: 1, height: "auto" }}
                                                    exit={{ opacity: 0, height: 0 }}
                                                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                                    className="overflow-hidden px-1.5 pb-1"
                                                >
                                                    <div className="grid grid-cols-2 gap-1 pt-1">
                                                        {ALL_LANGUAGES.map((lang) => (
                                                            <button
                                                                key={lang.code}
                                                                onClick={() => handleLanguageChange(lang.code)}
                                                                className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-[11px] font-medium transition-all duration-200 ${selectedLang === lang.code
                                                                    ? "bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/20 shadow-[0_0_10px_rgba(139,92,246,0.1)]"
                                                                    : "bg-white/[0.02] text-white/40 hover:bg-white/[0.06] hover:text-white/70"
                                                                    }`}
                                                            >
                                                                <span className="text-sm">{lang.flag}</span>
                                                                <span className="flex-1 text-left">{lang.label}</span>
                                                                {selectedLang === lang.code && (
                                                                    <svg className="h-3 w-3 text-violet-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                                                )}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>

                                    <div className="h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent my-1 mx-2" />

                                    {/* Delete All Conversations */}
                                    <button
                                        onClick={() => setShowDeleteConfirm(true)}
                                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-red-500/10 text-orange-400/60 hover:text-orange-400 transition-all duration-200 group/item"
                                    >
                                        <div className="w-7 h-7 rounded-lg bg-orange-500/[0.06] flex items-center justify-center group-hover/item:bg-orange-500/10 transition-colors">
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </div>
                                        <span className="text-[13px] font-medium">{t("chat.deleteAll")}</span>
                                    </button>

                                    <div className="h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent my-1 mx-2" />

                                    {/* Sign Out */}
                                    <button
                                        onClick={() => signOut()}
                                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-red-500/10 text-red-400/60 hover:text-red-400 transition-all duration-200 group/item"
                                    >
                                        <div className="w-7 h-7 rounded-lg bg-red-500/[0.06] flex items-center justify-center group-hover/item:bg-red-500/10 transition-colors">
                                            <LogOut className="h-3.5 w-3.5" />
                                        </div>
                                        <span className="text-[13px] font-medium">{t("profile.logout")}</span>
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Settings Toggle */}
                        <button
                            onClick={() => setSettingsOpen(!settingsOpen)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all duration-300 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:justify-center group/settings ${settingsOpen
                                ? "bg-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                                : "text-white/40 hover:text-white/70 hover:bg-white/[0.03]"
                                }`}
                        >
                            <Settings className={`h-4 w-4 shrink-0 transition-transform duration-500 ${settingsOpen ? "rotate-90 text-violet-400" : "group-hover/settings:rotate-45"}`} />
                            <span className="text-[13px] font-medium group-data-[collapsible=icon]:hidden">{t("chat.settings")}</span>
                        </button>
                    </div>
                </SidebarFooter>
            </Sidebar>

            {/* ═══════════════════════════════════════════════════════════
                PROFILE MODAL — Liquid Glass
            ═══════════════════════════════════════════════════════════ */}
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileSelect} />
            <AnimatePresence>
                {profileOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 md:p-12 bg-black/60 backdrop-blur-md"
                        onClick={(e) => e.target === e.currentTarget && setProfileOpen(false)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 20, filter: "blur(8px)" }}
                            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                            exit={{ opacity: 0, scale: 0.95, y: 10, filter: "blur(4px)" }}
                            transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            className="w-full max-w-5xl max-h-[90vh] h-auto flex flex-col bg-[#0a090f]/90 backdrop-blur-[60px] backdrop-saturate-150 border border-white/[0.06] rounded-[28px] overflow-hidden shadow-[0_40px_120px_rgba(0,0,0,0.9),0_0_1px_rgba(255,255,255,0.05)] relative"
                        >
                            {/* ── Ambient Glows ── */}
                            <div className="pointer-events-none absolute -top-32 -right-32 w-64 h-64 rounded-full bg-violet-600/[0.08] blur-[100px]" />
                            <div className="pointer-events-none absolute -bottom-32 -left-32 w-64 h-64 rounded-full bg-fuchsia-600/[0.06] blur-[100px]" />
                            {/* Top shine line */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                            {/* Header */}
                            <div className="flex items-center justify-between p-6 md:px-8 border-b border-white/[0.04] relative z-10">
                                <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center border border-violet-500/20">
                                        <Sparkles className="h-4 w-4 text-violet-400" />
                                    </div>
                                    {t("profile.title", "Profile Overview")}
                                </h2>
                                <button
                                    onClick={() => setProfileOpen(false)}
                                    className="p-2 rounded-full bg-white/[0.04] text-white/40 hover:text-white hover:bg-white/[0.08] transition-all duration-200 hover:rotate-90"
                                >
                                    <X className="h-4.5 w-4.5" />
                                </button>
                            </div>

                            {/* Content */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 md:p-8 flex flex-col lg:flex-row gap-6 min-h-0 relative z-10">

                                {/* ── Left Column: Avatar ── */}
                                <div className="w-full lg:w-[35%] flex flex-col gap-5">
                                    <div className="bg-white/[0.02] border border-white/[0.04] rounded-[24px] p-6 flex flex-col items-center relative overflow-hidden backdrop-blur-xl">
                                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-violet-600/[0.04] to-fuchsia-600/[0.02]" />

                                        {/* Avatar */}
                                        <div className="relative w-36 h-36 rounded-2xl overflow-hidden group shadow-[0_10px_40px_rgba(139,92,246,0.15)] ring-1 ring-white/10 mb-5 bg-gradient-to-br from-violet-600/20 to-fuchsia-600/20">
                                            {avatarUrl ? (
                                                <img
                                                    src={avatarUrl}
                                                    alt={displayName}
                                                    className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${isUploading ? 'opacity-40 blur-md' : ''}`}
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-white/80 text-5xl font-bold bg-gradient-to-br from-violet-600/40 to-fuchsia-600/40">
                                                    {initials}
                                                </div>
                                            )}

                                            {isUploading && (
                                                <div className="absolute inset-0 flex items-center justify-center z-20">
                                                    <Loader2 className="w-8 h-8 text-white animate-spin" />
                                                </div>
                                            )}

                                            {/* Upload overlay */}
                                            <div className="absolute inset-x-2 bottom-2 z-10">
                                                <button
                                                    onClick={() => fileInputRef.current?.click()}
                                                    disabled={isUploading}
                                                    className="w-full text-[11px] font-semibold text-white/90 bg-black/40 backdrop-blur-xl hover:bg-black/50 transition-all px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 border border-white/10"
                                                >
                                                    <Camera className="w-3 h-3" />
                                                    {t("profile.uploadImage", "Change Picture")}
                                                </button>
                                            </div>
                                        </div>

                                        <h3 className="text-xl font-bold text-white text-center tracking-tight">{displayName}</h3>
                                        {autoUserId && (
                                            <p className="text-[11px] text-violet-300/60 font-mono tracking-wider mt-2 bg-violet-500/[0.08] px-3 py-1 rounded-full border border-violet-500/10">{autoUserId}</p>
                                        )}

                                        <div className="w-full h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent my-5" />

                                        {/* Action Buttons */}
                                        <div className="flex flex-col gap-2.5 w-full relative z-10">
                                            {isEditingProfile ? (
                                                <button
                                                    onClick={handleSaveProfile}
                                                    disabled={isSavingProfile}
                                                    className={`w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 backdrop-blur-md border border-emerald-500/20 hover:border-emerald-500/40 transition-all duration-300 text-emerald-300 text-[13px] font-semibold shadow-[0_4px_20px_rgba(52,211,153,0.08)] hover:shadow-[0_4px_20px_rgba(52,211,153,0.15)] ${isSavingProfile ? 'opacity-60 cursor-not-allowed' : ''}`}
                                                >
                                                    {isSavingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                                    {t("profile.saveChanges", "Save Changes")}
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={toggleEditMode}
                                                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] backdrop-blur-md border border-white/[0.06] hover:border-white/[0.1] transition-all duration-300 text-white text-[13px] font-semibold"
                                                >
                                                    <Edit3 className="h-4 w-4 text-violet-300" />
                                                    {t("profile.editInfo", "Edit Information")}
                                                </button>
                                            )}

                                            <button
                                                onClick={() => signOut()}
                                                className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl bg-red-500/[0.06] hover:bg-red-500/[0.12] backdrop-blur-md border border-red-500/10 hover:border-red-500/25 transition-all duration-300 text-red-400/80 hover:text-red-400 text-[13px] font-semibold"
                                            >
                                                <LogOut className="h-4 w-4" />
                                                {t("profile.logout", "Log Out")}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Subscription Card */}
                                    <div className="bg-white/[0.02] border border-white/[0.04] rounded-[24px] p-5 backdrop-blur-xl relative overflow-hidden">
                                        <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-amber-500/[0.04] blur-[50px]" />
                                        <h4 className="text-[10px] font-bold text-white/25 mb-4 flex items-center gap-2 uppercase tracking-[0.15em]">
                                            <Sparkles className="h-3.5 w-3.5 text-amber-400/80" />
                                            Subscription
                                        </h4>
                                        <div className="flex items-center justify-between border border-white/[0.05] bg-white/[0.02] p-4 rounded-2xl">
                                            <div className="flex flex-col gap-1.5">
                                                <span className="text-base font-bold text-white">{dbProfile?.plan || "Free"} Plan</span>
                                                <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-500/[0.08] border border-emerald-500/15 px-2 py-0.5 rounded-md w-fit tracking-wider uppercase">Active</span>
                                            </div>
                                            <button className="text-[11px] font-semibold bg-gradient-to-r from-violet-600/80 to-fuchsia-600/80 hover:from-violet-500 hover:to-fuchsia-500 px-4 py-2 rounded-xl text-white transition-all duration-300 shadow-[0_4px_15px_rgba(139,92,246,0.2)]">
                                                Upgrade
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* ── Right Column: Details ── */}
                                <div className="w-full lg:w-[65%] flex flex-col gap-5">
                                    {/* Personal Details */}
                                    <div className="bg-white/[0.02] border border-white/[0.04] rounded-[24px] p-6 md:p-7 backdrop-blur-xl relative overflow-hidden">
                                        <div className="pointer-events-none absolute -top-20 -left-20 w-40 h-40 rounded-full bg-violet-600/[0.04] blur-[80px]" />
                                        <h4 className="text-[10px] font-bold text-white/25 mb-5 uppercase tracking-[0.15em] flex items-center gap-2 relative z-10">
                                            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shadow-[0_0_6px_rgba(139,92,246,0.5)]" />
                                            Personal Details
                                        </h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-10">
                                            {/* Name */}
                                            <div className="flex flex-col p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/[0.03] transition-all duration-200 group/field">
                                                <span className="text-[10px] font-bold text-violet-300/40 uppercase tracking-[0.12em] mb-1.5">{t("profile.name", "Name")}</span>
                                                {isEditingProfile ? (
                                                    <input type="text" value={editForm.name} onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))} className="bg-black/30 border border-white/[0.08] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-400/40 focus:ring-1 focus:ring-violet-400/20 w-full transition-all" />
                                                ) : (
                                                    <span className="text-[14px] font-medium text-white/85 truncate">{dbProfile?.name || displayName}</span>
                                                )}
                                            </div>

                                            {/* Email */}
                                            <div className="flex flex-col p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/[0.03] transition-all duration-200">
                                                <span className="text-[10px] font-bold text-violet-300/40 uppercase tracking-[0.12em] mb-1.5">Email</span>
                                                <span className="text-[14px] font-medium text-white/85 truncate">{user?.primaryEmailAddress?.emailAddress || t("profile.notSpecified", "Not specified")}</span>
                                            </div>

                                            {/* Tone */}
                                            <div className="flex flex-col p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/[0.03] transition-all duration-200">
                                                <span className="text-[10px] font-bold text-violet-300/40 uppercase tracking-[0.12em] mb-1.5">{t("profile.tone", "Preferred Tone")}</span>
                                                {isEditingProfile ? (
                                                    <input type="text" value={editForm.tone} onChange={(e) => setEditForm(prev => ({ ...prev, tone: e.target.value }))} placeholder={t("profile.tonePlaceholder", "e.g. Professional")} className="bg-black/30 border border-white/[0.08] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-400/40 focus:ring-1 focus:ring-violet-400/20 w-full transition-all" />
                                                ) : (
                                                    <span className="text-[14px] font-medium text-white/85 truncate">{dbProfile?.tone || t("profile.notSpecified", "Not specified")}</span>
                                                )}
                                            </div>

                                            {/* Marketing Field */}
                                            <div className="flex flex-col p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/[0.03] transition-all duration-200">
                                                <span className="text-[10px] font-bold text-violet-300/40 uppercase tracking-[0.12em] mb-1.5">{t("profile.marketingField", "Marketing Field")}</span>
                                                {isEditingProfile ? (
                                                    <input type="text" value={editForm.marketingTypes.join(", ")} onChange={(e) => setEditForm(prev => ({ ...prev, marketingTypes: e.target.value.split(",").map(s => s.trim()).filter(Boolean) }))} placeholder={t("profile.marketingPlaceholder", "e.g. SEO, Content")} className="bg-black/30 border border-white/[0.08] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-400/40 focus:ring-1 focus:ring-violet-400/20 w-full transition-all" />
                                                ) : (
                                                    <span className="text-[14px] font-medium text-white/85 truncate">{dbProfile?.marketingTypes?.length ? dbProfile.marketingTypes.join(", ") : t("profile.notSpecified", "Not specified")}</span>
                                                )}
                                            </div>

                                            {/* Phone */}
                                            <div className="flex flex-col p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/[0.03] transition-all duration-200">
                                                <span className="text-[10px] font-bold text-violet-300/40 uppercase tracking-[0.12em] mb-1.5">{t("profile.phone", "Phone Number")}</span>
                                                {isEditingProfile ? (
                                                    <input type="tel" value={editForm.phone} onChange={(e) => setEditForm(prev => ({ ...prev, phone: e.target.value }))} className="bg-black/30 border border-white/[0.08] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-400/40 focus:ring-1 focus:ring-violet-400/20 w-full transition-all" />
                                                ) : (
                                                    <span className="text-[14px] font-medium text-white/85 truncate">{dbProfile?.phone || t("profile.notSpecified", "Not specified")}</span>
                                                )}
                                            </div>

                                            {/* Account Created */}
                                            <div className="flex flex-col p-4 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/[0.03] transition-all duration-200">
                                                <span className="text-[10px] font-bold text-violet-300/40 uppercase tracking-[0.12em] mb-1.5">{t("profile.accountCreated", "Account Created")}</span>
                                                <span className="text-[14px] font-medium text-white/85 truncate">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : t("profile.notSpecified", "Not specified")}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Quick Settings */}
                                    <div className="bg-white/[0.02] border border-white/[0.04] rounded-[24px] p-6 md:p-7 backdrop-blur-xl relative overflow-hidden">
                                        <div className="pointer-events-none absolute -bottom-20 -right-20 w-40 h-40 rounded-full bg-amber-500/[0.03] blur-[80px]" />
                                        <h4 className="text-[10px] font-bold text-white/25 mb-5 uppercase tracking-[0.15em] flex items-center gap-2 relative z-10">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.5)]" />
                                            Quick Settings
                                        </h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-10">
                                            <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="flex items-center justify-between p-4 bg-white/[0.02] hover:bg-white/[0.05] rounded-2xl border border-white/[0.03] transition-all duration-200 group/btn">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-white/[0.04] rounded-xl group-hover/btn:bg-white/[0.08] transition-colors">
                                                        {theme === "dark" ? <Moon className="h-4 w-4 text-indigo-300" /> : <Sun className="h-4 w-4 text-amber-300" />}
                                                    </div>
                                                    <span className="text-[13px] font-semibold text-white/80">Appearance</span>
                                                </div>
                                                <span className="text-[11px] font-medium text-white/25 bg-white/[0.04] px-2.5 py-1 rounded-lg">{theme === "dark" ? "Dark" : "Light"}</span>
                                            </button>

                                            <button onClick={() => setNotifications(!notifications)} className="flex items-center justify-between p-4 bg-white/[0.02] hover:bg-white/[0.05] rounded-2xl border border-white/[0.03] transition-all duration-200 group/btn">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-white/[0.04] rounded-xl group-hover/btn:bg-white/[0.08] transition-colors">
                                                        {notifications ? <Bell className="h-4 w-4 text-emerald-400" /> : <BellOff className="h-4 w-4 text-white/30" />}
                                                    </div>
                                                    <span className="text-[13px] font-semibold text-white/80">Notifications</span>
                                                </div>
                                                <div className={`w-10 h-[22px] rounded-full relative transition-all duration-300 ${notifications ? 'bg-violet-500/70 shadow-[0_0_10px_rgba(139,92,246,0.2)]' : 'bg-white/[0.08]'}`}>
                                                    <div className={`absolute top-[3px] w-4 h-4 bg-white rounded-full shadow-md transition-all duration-300 ease-[cubic-bezier(0.68,-0.55,0.265,1.55)] ${notifications ? 'left-[22px]' : 'left-[3px]'}`} />
                                                </div>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ═══════════════════════════════════════════════════════════
                DELETE CONFIRMATION MODAL
            ═══════════════════════════════════════════════════════════ */}
            <AnimatePresence>
                {showDeleteConfirm && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4"
                        onClick={() => !isDeletingConversations && setShowDeleteConfirm(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-[#0f0e14]/95 backdrop-blur-[40px] border border-red-500/20 rounded-3xl p-8 max-w-md w-full shadow-[0_20px_60px_rgba(239,68,68,0.3)] relative overflow-hidden"
                        >
                            {/* Glow effect */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-px bg-gradient-to-r from-transparent via-red-400/40 to-transparent" />
                            <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-40 h-40 rounded-full bg-red-500/10 blur-[80px]" />

                            {/* Icon */}
                            <div className="relative z-10 flex justify-center mb-6">
                                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                                    <Trash2 className="w-8 h-8 text-red-400" />
                                </div>
                            </div>

                            {/* Content */}
                            <div className="relative z-10 text-center mb-8">
                                <h3 className="text-xl font-bold text-white mb-3">{t("chat.deleteConfirmTitle")}</h3>
                                <p className="text-sm text-white/50 leading-relaxed">
                                    {t("chat.deleteConfirmMessage")}
                                </p>
                            </div>

                            {/* Actions */}
                            <div className="relative z-10 flex gap-3">
                                <button
                                    onClick={() => setShowDeleteConfirm(false)}
                                    disabled={isDeletingConversations}
                                    className="flex-1 px-4 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-white/70 hover:text-white font-medium text-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {t("chat.cancel")}
                                </button>
                                <button
                                    onClick={handleDeleteAllConversations}
                                    disabled={isDeletingConversations}
                                    className="flex-1 px-4 py-3 rounded-xl bg-red-500/90 hover:bg-red-500 text-white font-semibold text-sm transition-all duration-200 shadow-[0_0_20px_rgba(239,68,68,0.3)] hover:shadow-[0_0_30px_rgba(239,68,68,0.5)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {isDeletingConversations ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            {t("chat.deleting")}
                                        </>
                                    ) : (
                                        <>
                                            <Trash2 className="w-4 h-4" />
                                            {t("chat.deleteButton")}
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}

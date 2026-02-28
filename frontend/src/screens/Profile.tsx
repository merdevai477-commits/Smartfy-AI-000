"use client";

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@clerk/nextjs";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { getToken } = useAuth();
  const [isLoading, setIsLoading] = useState(true);

  const isClerkEnabled = typeof process !== 'undefined' && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!isClerkEnabled) {
    return null;
  }

  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandDescription, setBrandDescription] = useState("");
  const [address, setAddress] = useState("");
  const [tone, setTone] = useState("");
  const [phone, setPhone] = useState("");
  const [marketingTypes, setMarketingTypes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Load profile from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("smartfy_profile");
    if (stored) {
      const profile = JSON.parse(stored);
      setName(profile.name ?? "");
      setBrandName(profile.brandName ?? "");
      setBrandDescription(profile.brandDescription ?? "");
      setAddress(profile.address ?? "");
      setTone(profile.tone ?? "");
      setPhone(profile.phone ?? "");
      setMarketingTypes(profile.marketingTypes ?? []);
    }
    setIsLoading(false);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      const token = await getToken();
      if (!token) {
        setMessage("انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى.");
        return;
      }

      const profile = {
        name: name.trim() || undefined,
        brandName: brandName.trim() || undefined,
        brandDescription: brandDescription.trim() || undefined,
        address: address.trim() || undefined,
        tone: tone.trim() || undefined,
        phone: phone.trim() || undefined,
        marketingTypes,
      };

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify(profile),
      });

      if (!response.ok) {
        throw new Error("Failed to update profile");
      }

      // Update localStorage
      localStorage.setItem("smartfy_profile", JSON.stringify(profile));

      setMessage("تم تحديث البروفايل بنجاح ✅");
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "حدث خطأ أثناء حفظ التغييرات.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full py-10">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-xl mx-auto py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold mb-1">
            {t("onboarding.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            حدّث بياناتك الشخصية علشان Smartfy يفهم البراند والتون بتاعك.
          </p>
        </div>
        <form onSubmit={handleSave} className="space-y-4 glass p-4 rounded-2xl">
          <div className="space-y-2">
            <Label htmlFor="name">الاسم</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اكتب اسمك"
              className="bg-background/50"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="brandName">اسم البراند (اختياري)</Label>
            <Input
              id="brandName"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="مثال: Smartfy Studio"
              className="bg-background/50"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="brandDescription">نبذة عن البراند (اختياري)</Label>
            <textarea
              id="brandDescription"
              value={brandDescription}
              onChange={(e) => setBrandDescription(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background/50 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              placeholder="مثال: نحن شركة متخصصة في التسويق الرقمي ونساعد الشركات الصغيرة على النمو..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">العنوان أو المنطقة (اختياري)</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="القاهرة، السعودية، إلخ"
              className="bg-background/50"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tone">أسلوب الكلام المفضل (اختياري)</Label>
            <textarea
              id="tone"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              rows={4}
              className="w-full rounded-md border bg-background/50 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              placeholder="أمثلة:&#10;• رد عليا بالعامية المصرية بأسلوب ودود وبسيط&#10;• استخدم اللهجة الخليجية في الردود&#10;• تكلم معايا بالفصحى بأسلوب احترافي&#10;• كن مرح وإبداعي في ردودك"
            />
            <p className="text-xs text-muted-foreground">
              💡 اكتب هنا إزاي تحب Smartfy يتكلم معاك (عامية، فصحى، مهني، ودود، إلخ)
            </p>
          </div>
          {message && (
            <p className="text-sm text-muted-foreground">{message}</p>
          )}
          <Button
            type="submit"
            disabled={saving}
            className="gradient-bg text-primary-foreground"
          >
            {saving ? "جارِ الحفظ..." : "حفظ التغييرات"}
          </Button>
        </form>
      </div>
    </DashboardLayout>
  );
}


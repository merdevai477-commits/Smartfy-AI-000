import { ProfanityLogModel } from "../db/models";

const ARABIC_PROFANITY = [
  'كسمك', 'كس امك', 'كس اختك', 'يا ابن الشرموطة', 'شرموطة', 'شرموط',
  'يا عرص', 'عرص', 'يا خول', 'خول', 'متناك', 'متناكة', 'نيك',
  'ابن الوسخة', 'يا وسخ', 'يا وسخة', 'ابن المتناكة', 'احا', 'اح',
  'زبي', 'زب', 'طيز', 'يا حيوان', 'يا كلب', 'يا حمار',
  'ابن الكلب', 'ابن الحرام', 'يا لعين', 'يا منيوك',
  'امك', 'اختك', 'ابوك', 'ابن اللبوة',
  'يا واطي', 'يا قذر', 'يا قحبة', 'قحبة', 'يا ديوث', 'ديوث',
  'عيل وسخ', 'يا زبالة', 'انجس', 'يا نجس', 'يا قرد',
  'يلعن', 'يلعن ابوك', 'يلعن امك', 'يلعن دينك',
];

const ENGLISH_PROFANITY = [
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bullshit',
  'asshole', 'bitch', 'bastard', 'damn', 'dick', 'pussy',
  'cunt', 'whore', 'slut', 'nigger', 'nigga', 'retard',
  'idiot', 'stupid', 'dumbass', 'jackass',
];

export function isProfane(text: string): boolean {
  if (!text) return false;
  const normalizedText = text
    .toLowerCase()
    .replace(/[^\w\s\u0600-\u06FF]/g, '') // Keep letters, numbers, spaces, Arabic
    .replace(/\s+/g, ' ')
    .trim();

  // Check Arabic profanity
  for (const word of ARABIC_PROFANITY) {
    if (normalizedText.includes(word)) {
      console.warn(`[Moderation] Profanity detected (AR): "${word}" in message`);
      return true;
    }
  }

  // Check English profanity (word boundary matching)
  const words = normalizedText.split(/\s+/);
  for (const word of words) {
    if (ENGLISH_PROFANITY.includes(word)) {
      console.warn(`[Moderation] Profanity detected (EN): "${word}" in message`);
      return true;
    }
  }

  return false;
}

export async function logProfanity(clerkId: string, conversationId: string, content: string) {
  return ProfanityLogModel.create({
    clerkId,
    conversationId,
    content,
  });
}

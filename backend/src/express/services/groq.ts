import { baseSystemPrompt } from "./prompts";

const baseUrl = "https://api.groq.com/openai/v1";

const textModel = "llama-3.3-70b-versatile";
const visionModel = "llama-3.2-90b-vision-preview";

const generationConfig = {
  temperature: 0.8,
  max_tokens: 4096,
  top_p: 0.95,
};

export type HistoryMessage = { role: "user" | "assistant"; content: string };

export type UserContext = {
  name?: string | null;
  brandName?: string | null;
  brandDescription?: string | null;
  address?: string | null;
  tone?: string | null;
  marketingTypes?: string[];
  fieldOfInterest?: string | null;
};

/**
 * Generates the welcome prompt when a new conversation starts.
 */
export async function generateWelcomeMessage(userContext?: UserContext): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY || "";
  if (!apiKey) throw new Error("GROQ_API_KEY is required");

  const userName = userContext?.name || "صديقي";
  let contextAdditions = "";
  if (userContext?.brandName) contextAdditions += `البراند: ${userContext.brandName}. `;
  if (userContext?.fieldOfInterest) contextAdditions += `المجال: ${userContext.fieldOfInterest}. `;

  const system = baseSystemPrompt + `\n\nأنت الآن ترحب بالمستخدم في محادثة جديدة. التزم بالأسلوب المطلوب.`;
  const toneInstruction = userContext?.tone ? `\n\n**تعليمات هامة جداً**: هذا المستخدم اختار الرد بنبرة/أسلوب كلام "${userContext.tone}". يجب أن تلتزم بهذه النبرة حرفياً في ردك القادم وكل ردودك.` : `\n\n**تعليمات**: تحدث بأسلوب ودود ومُرحّب.`;

  const instruction = `المستخدم "${userName}" دخل إلى شات جديد للتو.
اكتب له رسالة ترحيبية قصيرة وجذابة جداً، تتضمن:
1. الترحيب به بالاسم والتعبير عن سعادتك بعودته/بوجوده وتجهيز طاقتك لمساعدته.
2. سؤاله "تحب نتكلم عن إيه؟"
3. اقترح له 4 مواضيع ممتازة بناءً على تفاصيل مشروعه. (اكتبها كنقاط سريعة)

تفاصيل مشروع المستخدم لإلهامك في المواضيع: ${contextAdditions || "غير محددة بوضوح حتى الآن، اقترح مواضيع أساسية قوية في التسويق."}

${toneInstruction}
للتذكير: إن لم يكمل المستخدم بيانات البروفايل (مثل البراند)، يمكن أن تشير بلطف شديد أن إكمال الإعدادات (البروفايل) سيساعدك على إعطاء نتائج أفضل، لكن لا تجعلها ثقيلة الظل!`;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: textModel,
        messages: [
          { role: "system", content: system },
          { role: "user", content: instruction }
        ],
        temperature: 0.9,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to get welcome message");
    }
    const json = await response.json();
    return json.choices?.[0]?.message?.content || `أهلاً ${userName}! 👋 أنا Smartfy AI Beta، جاهز نكسر الدنيا في التسويق؟ تحب نبدأ نتكلم عن إيه دلوقتي؟ 🚀`;
  } catch (err) {
    console.error("Welcome message generation error:", err);
    return `أهلاً بك! 👋 أنا Smartfy AI Beta. تحب نبدأ نتكلم عن إيه دلوقتي؟ 🚀`;
  }
}


export async function* generateStreamingResponse(
  content: string,
  conversationHistory: HistoryMessage[],
  user?: UserContext,
  imageData?: string, // base64 encoded image
  imageMimeType?: string,
): AsyncGenerator<string, void, unknown> {
  const apiKey = process.env.GROQ_API_KEY || "";
  if (!apiKey) throw new Error("GROQ_API_KEY is required");

  // Keep up to 30 messages history for far wider context (expanding memory)
  const history = conversationHistory.slice(-30).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const userLines: string[] = [];
  if (user?.name) userLines.push(`- اسم المستخدم: ${user.name}`);
  if (user?.brandName) userLines.push(`- اسم البراند (المشروع): ${user.brandName}`);
  if (user?.brandDescription) userLines.push(`- طبيعة و تفاصيل المشروع: ${user.brandDescription}`);
  if (user?.address) userLines.push(`- عنوان/موقع الاستهداف: ${user.address}`);
  if (user?.tone) userLines.push(`- بناءً على طلب المستخدم، الأسلوب المفضل والمطلوب للحديث: **${user.tone}**`);
  if (user?.fieldOfInterest) userLines.push(`- مجال المشـروع: ${user.fieldOfInterest}`);
  if (user?.marketingTypes && user.marketingTypes.length > 0) {
    userLines.push(`- أنواع التسويق التي يطلبها/يهتم بها: ${user.marketingTypes.join(", ")}`);
  }

  const hasEmptyProfileData = !user?.brandName || !user?.brandDescription || !user?.fieldOfInterest;

  const personalizedPrompt =
    baseSystemPrompt +
    (userLines.length
      ? `\n\n## معلومات وبيانات المستخدم ومشروعه (لا تنسها أبدًا خلال المحادثة!)\n${userLines.join("\n")}\n\n⚠️ **تعليمات قاطعة وإلزامية:**\n- راعي "طبيعة المشروع" و"تفاصيل المشروع" في أي اقتراحات استراتيجية تبنيها.\n- إن كان المستخدم قد وضع نبرة حديث (Tone) يجب أن تتحدث وتكتب حصرياً بهذة النبرة!\n- ${hasEmptyProfileData ? "لاحظ أن بعض بيانات المستخدم (مثل وصف البراند أو مجاله) لم تكتمل. اطلب منه بأسلوب ودود وفي سياق الكلام أحياناً أن يقوم بزيارة صفحة 'البروفايل' الخاص به لاكمال هذه البيانات لكي يتم تقديم أفضل وأكثر الاستراتيجيات دقة له." : ""}\n`
      : "\n\n⚠️ الرجاء تنبيه المستخدم بلطف شديد أن يقوم بزيارة صفحة الاِعدادات/البروفايل الخاصة به لملء بيانات البراند والـ Tone لكي تكون أذكى وأكثر افادة له في المحادثة.");

  let finalUserMessage: any;
  let modelName = textModel;

  if (imageData && imageMimeType) {
    // Has image -> use Vision model
    modelName = visionModel;
    finalUserMessage = {
      role: "user",
      content: [
        { type: "text", text: content || "الرجاء تحليل هذه الصورة بناءً على خبرتك كخبير تسويق Smartfy AI." },
        {
          type: "image_url",
          image_url: {
            url: `data:${imageMimeType};base64,${imageData}`,
          },
        },
      ],
    };
  } else {
    finalUserMessage = { role: "user", content };
  }

  const messages = [
    { role: "system", content: personalizedPrompt },
    ...history,
    finalUserMessage,
  ];

  console.log(`\n🤖 الموديل المُختار: ${modelName} | رسالة فيها صورة؟ ${!!imageData}`);

  const startTime = Date.now();

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      messages,
      temperature: generationConfig.temperature,
      max_tokens: generationConfig.max_tokens,
      top_p: generationConfig.top_p,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(`Groq API error: ${response.status} - ${errorText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response reader available");

  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") continue;

      try {
        const parsed = JSON.parse(data);
        const delta = parsed.choices?.[0]?.delta?.content;

        if (delta) {
          yield delta;
        }
      } catch (err) {
        // ignore parse errors
      }
    }
  }

  const endTime = Date.now();
  console.log(`\n✅ استجاب الموديل في: ${((endTime - startTime) / 1000).toFixed(2)} ثانية`);
}

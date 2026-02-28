import { Router } from "express";
import { Buffer } from "buffer";
import rateLimit from "express-rate-limit";
import {
  createConversation,
  listConversations,
  findConversationByIdAndUser,
  touchConversation,
} from "../services/conversations";
import { createMessage, findLastN, listMessages, checkImageUploadLimit, checkDailyMessageLimit } from "../services/messages";
import { generateStreamingResponse, generateWelcomeMessage } from "../services/groq";
import { findOrCreateUser } from "../services/users";
import { isProfane, logProfanity } from "../services/moderation";
import { ConversationModel } from "../db/models";

export const conversationsRouter = Router();

// ─── Rate Limiter For Message Streaming ─────────────────────────────
const messageLimiter = rateLimit({
  windowMs: 60_000, // 1 minute
  max: 20, // 20 streamed messages per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: "لقد تجاوزت الحد المسموح للرسائل الآن. حاول مرة أخرى بعد دقيقة.",
      code: "MESSAGE_RATE_LIMITED",
    });
  },
});

conversationsRouter.post("/", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const title = typeof req.body?.title === "string" ? req.body.title : undefined;
  const conv = await createConversation(clerkId, title);

  // Create and save welcome message asynchronously
  try {
    const user = await findOrCreateUser(clerkId);
    const userCtx = {
      name: user?.name ?? undefined,
      brandName: (user as any)?.brandName ?? undefined,
      brandDescription: (user as any)?.brandDescription ?? undefined,
      tone: (user as any)?.tone ?? undefined,
      fieldOfInterest: (user as any)?.fieldOfInterest ?? undefined,
    };

    const welcome = await generateWelcomeMessage(userCtx);
    await createMessage({
      conversationId: conv.id,
      clerkId,
      role: "assistant",
      content: welcome,
    });
  } catch (err) {
    console.error("[Conversations] Failed to generate welcome message:", err);
    await createMessage({
      conversationId: conv.id,
      clerkId,
      role: "assistant",
      content: "أهلاً بك! 👋 أنا Smartfy AI Beta، شريكك التسويقي. تحب نبدأ إزاي النهارده؟ 🚀",
    });
  }

  res.json(conv);
});

conversationsRouter.get("/", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });
  const list = await listConversations(clerkId);
  res.json(list);
});

conversationsRouter.get("/:id", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });
  const id = req.params.id as string;
  const conv = await findConversationByIdAndUser(id, clerkId);
  if (!conv) return res.json({ conversation: null, messages: [] });
  const messages = await listMessages(id);
  res.json({ conversation: conv, messages, isBlocked: !!conv.isBlocked });
});

conversationsRouter.delete("/", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  try {
    const { ConversationModel, MessageModel } = await import("../db/models.js");

    // Get all user conversations
    const userConversations = await ConversationModel.find({ clerkId });
    const conversationIds = userConversations.map(c => c._id.toString());

    // Delete all messages for these conversations
    const deletedMessages = await MessageModel.deleteMany({
      conversationId: { $in: conversationIds }
    });

    // Delete all conversations
    const deletedConversations = await ConversationModel.deleteMany({ clerkId });

    console.log(`🗑️  Deleted ${deletedConversations.deletedCount} conversations and ${deletedMessages.deletedCount} messages for user ${clerkId}`);

    res.json({
      success: true,
      deletedConversations: deletedConversations.deletedCount,
      deletedMessages: deletedMessages.deletedCount
    });
  } catch (error) {
    console.error('Error deleting conversations:', error);
    res.status(500).json({ error: "Failed to delete conversations" });
  }
});

conversationsRouter.post("/:id/messages", messageLimiter, async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });
  const id = req.params.id as string;

  const conv = await findConversationByIdAndUser(id, clerkId);
  if (!conv) return res.status(404).json({ error: "Conversation not found" });

  if (conv.isBlocked) {
    return res.status(403).json({
      error: "Conversation Blocked",
      message: "تم إغلاق هذه المحادثة بسبب استخدام ألفاظ غير لائقة. يرجى إنشاء محادثة جديدة.",
      isBlocked: true,
    });
  }

  const content = typeof req.body?.content === "string" ? req.body.content : "";
  const imageData = typeof req.body?.imageData === "string" ? req.body.imageData : undefined;
  const imageMimeType = typeof req.body?.imageMimeType === "string" ? req.body.imageMimeType : undefined;

  if (!content.trim() && !imageData) {
    return res.status(400).json({ error: "content is required" });
  }

  // Length check
  if (content.length > 5000) {
    return res.status(400).json({
      error: "Message Too Long",
      message: "الرسالة طويلة جداً. الحد الأقصى هو 5000 حرف.",
    });
  }

  // Profanity check
  if (isProfane(content)) {
    await logProfanity(clerkId, id, content);
    await ConversationModel.updateOne({ _id: id }, { $set: { isBlocked: true } });
    return res.status(403).json({
      error: "Profanity Detected",
      message: "تم إغلاق هذه المحادثة بسبب استخدام ألفاظ غير لائقة. يرجى إنشاء محادثة جديدة.",
      isBlocked: true,
    });
  }

  // Daily message limit check (free tier)
  const user = await findOrCreateUser(clerkId);
  if (user && user.plan === "free") {
    const limitStatus = await checkDailyMessageLimit(clerkId);
    if (!limitStatus.ok) {
      return res.status(429).json({
        error: "Daily Limit Reached",
        message: "لقد استنفذت عدد الرسائل اليومية (10 رسائل). قم بالترقية للحصول على رسائل غير محدودة.",
        dailyLimitReached: true,
        currentCount: limitStatus.count,
        maxCount: limitStatus.limit,
      });
    }
  }

  let imageSizeBytes = 0;
  if (imageData) {
    imageSizeBytes = Buffer.byteLength(imageData, "base64");
    const limit = await checkImageUploadLimit(clerkId, imageSizeBytes);
    if (!limit.ok) {
      return res.status(413).json({
        message: "لقد استنفدت الحد الأقصى لرفع الصور اليوم (10 ميجابايت).",
        error: "UPLOAD_LIMIT_EXCEEDED",
      });
    }
  }

  await createMessage({
    conversationId: id,
    clerkId,
    role: "user",
    content,
    imageData,
    imageMimeType,
    imageSizeBytes,
  });

  // Auto-generate title from first message if conversation has no title
  if (!conv.title || conv.title === "محادثة جديدة" || conv.title === "New conversation") {
    const { ConversationModel } = await import("../db/models.js");
    const shortTitle = content.length > 50 ? content.substring(0, 50) + "..." : content;
    await ConversationModel.findByIdAndUpdate(id, { title: shortTitle });
  }

  await touchConversation(id);

  const history = await findLastN(id, 30); // Expanded memory context to 30!

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  try {
    const generator = generateStreamingResponse(
      content,
      history.map((m) => ({ role: m.role, content: m.content })),
      {
        name: user?.name ?? undefined,
        brandName: (user as any)?.brandName ?? undefined,
        brandDescription: (user as any)?.brandDescription ?? undefined,
        address: (user as any)?.address ?? undefined,
        tone: (user as any)?.tone ?? undefined,
        marketingTypes: (user as any)?.marketingTypes ?? undefined,
        fieldOfInterest: (user as any)?.fieldOfInterest ?? undefined,
      },
      imageData, // vision
      imageMimeType
    );

    let fullAssistantResponse = "";
    for await (const chunk of generator) {
      fullAssistantResponse += chunk;
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }

    await createMessage({
      conversationId: id,
      clerkId,
      role: "assistant",
      content: fullAssistantResponse,
    });

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error('❌ خطأ في streaming:', err);
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error('📝 تفاصيل الخطأ:', errorMessage);
    res.write(`data: ${JSON.stringify({ error: "عذراً، حدث خطأ أثناء معالجة طلبك." })}\n\n`);
    res.end();
  }
});

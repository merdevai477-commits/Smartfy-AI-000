import { Router } from "express";
import { FeedbackModel } from "../db/models";

export const feedbackRouter = Router();

feedbackRouter.post("/", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { conversationId, messageId, type, content, userName, userEmail } = req.body;

  if (!conversationId || !type) {
    return res.status(400).json({ error: "conversationId and type are required" });
  }

  try {
    // If it's a like or dislike for a specific message, handle toggling 
    if (messageId && (type === "like" || type === "dislike")) {
      const existing = await FeedbackModel.findOne({ clerkId, messageId });
      if (existing) {
        if (existing.type === type) {
          // Toggle off
          await FeedbackModel.deleteOne({ _id: existing._id });
          return res.json({ success: true, action: "removed" });
        } else {
          // Switch type (like -> dislike or vice versa)
          existing.type = type;
          existing.content = content || existing.content;
          await existing.save();
          return res.json({ success: true, action: "updated" });
        }
      }
    }

    // Otherwise create new feedback
    const feedback = await FeedbackModel.create({
      clerkId,
      conversationId,
      messageId,
      type,
      content,
      userName,
      userEmail,
    });

    res.json({ success: true, feedback });
  } catch (error: any) {
    console.error("[Feedback] Error submitting feedback:", error);
    res.status(500).json({ error: "Failed to submit feedback", details: error.message });
  }
});

import { Router } from "express";
import { findOrCreateUser, updateUserProfile } from "../services/users";
import { checkDailyMessageLimit } from "../services/messages";

export const usersRouter = Router();

usersRouter.get("/me", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });
  const user = await findOrCreateUser(clerkId);
  res.json(user);
});

usersRouter.patch("/me", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });
  const user = await updateUserProfile(clerkId, req.body ?? {});
  res.json(user);
});

usersRouter.get("/usage", async (req, res) => {
  const clerkId = req.auth?.clerkId;
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const user = await findOrCreateUser(clerkId);
  const limitStatus = await checkDailyMessageLimit(clerkId);

  const resetTime = new Date();
  resetTime.setHours(24, 0, 0, 0); // Midnight today

  res.json({
    plan: user?.plan || 'free',
    messages: {
      count: limitStatus.count,
      limit: limitStatus.limit,
      ok: limitStatus.ok
    },
    resetsAt: resetTime.toISOString(),
  });
});


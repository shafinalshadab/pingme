import { prisma } from "./prisma";

const FREE_TIER_MONTHLY_LIMIT = 50;
const FREE_TIER_ALLOWED_CHANNELS = ["EMAIL", "TELEGRAM"];
const PREMIUM_TIER_ALLOWED_CHANNELS = ["EMAIL", "TELEGRAM", "WHATSAPP"];

export function getAllowedChannels(tier: string): string[] {
  if (tier === "PREMIUM") {
    return PREMIUM_TIER_ALLOWED_CHANNELS;
  }
  return FREE_TIER_ALLOWED_CHANNELS;
}

export function isChannelAllowed(tier: string, channel: string): boolean {
  const allowed = getAllowedChannels(tier);
  return allowed.includes(channel);
}

export function getMonthlyLimit(tier: string): number {
  if (tier === "PREMIUM") {
    return Infinity;
  }
  return FREE_TIER_MONTHLY_LIMIT;
}

export async function checkAndResetMonthlyLimit(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) return;

  const now = new Date();
  const lastReset = new Date(user.lastResetDate);
  
  // Check if we're in a new month
  if (
    now.getMonth() !== lastReset.getMonth() ||
    now.getFullYear() !== lastReset.getFullYear()
  ) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        remindersSent: 0,
        lastResetDate: now,
      },
    });
  }
}

export async function canCreateReminder(
  userId: string,
  channels: string[]
): Promise<{ allowed: boolean; reason?: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    return { allowed: false, reason: "User not found" };
  }

  // Check channels
  for (const channel of channels) {
    if (!isChannelAllowed(user.subscriptionTier, channel)) {
      return {
        allowed: false,
        reason: `Channel ${channel} is not available on your ${user.subscriptionTier} plan. Upgrade to Premium to use WhatsApp.`,
      };
    }
  }

  // Check monthly limit for free tier
  if (user.subscriptionTier === "FREE") {
    await checkAndResetMonthlyLimit(userId);
    
    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (updatedUser && updatedUser.remindersSent >= FREE_TIER_MONTHLY_LIMIT) {
      return {
        allowed: false,
        reason: `You've reached the monthly limit of ${FREE_TIER_MONTHLY_LIMIT} reminders. Upgrade to Premium for unlimited reminders.`,
      };
    }
  }

  return { allowed: true };
}

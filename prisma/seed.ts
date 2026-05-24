import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create admin user
  const adminPassword = await bcrypt.hash("admin123", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@pingme.com" },
    update: {},
    create: {
      name: "Admin User",
      email: "admin@pingme.com",
      password: adminPassword,
      role: "ADMIN",
      subscriptionTier: "PREMIUM",
      whatsappNumber: "+1234567890",
      telegramChatId: "123456789",
    },
  });
  console.log(`Created admin user: ${admin.email}`);

  // Create test user
  const userPassword = await bcrypt.hash("user123", 12);
  const user = await prisma.user.upsert({
    where: { email: "user@pingme.com" },
    update: {},
    create: {
      name: "Test User",
      email: "user@pingme.com",
      password: userPassword,
      role: "USER",
      subscriptionTier: "FREE",
      whatsappNumber: null,
      telegramChatId: null,
    },
  });
  console.log(`Created test user: ${user.email}`);

  // Create premium test user
  const premiumPassword = await bcrypt.hash("premium123", 12);
  const premiumUser = await prisma.user.upsert({
    where: { email: "premium@pingme.com" },
    update: {},
    create: {
      name: "Premium User",
      email: "premium@pingme.com",
      password: premiumPassword,
      role: "USER",
      subscriptionTier: "PREMIUM",
      whatsappNumber: "+1987654321",
      telegramChatId: "987654321",
    },
  });
  console.log(`Created premium user: ${premiumUser.email}`);

  // Create some sample reminders
  const now = new Date();
  const sampleReminders = [
    {
      title: "Team Standup Meeting",
      message: "Join the daily standup meeting in the main conference room",
      scheduledAt: new Date(now.getTime() + 3600000), // 1 hour from now
      channels: JSON.stringify(["EMAIL", "TELEGRAM"]),
      userId: user.id,
    },
    {
      title: "Project Deadline",
      message: "Submit the Q2 project deliverables before EOD",
      scheduledAt: new Date(now.getTime() + 86400000), // 1 day from now
      channels: JSON.stringify(["EMAIL"]),
      userId: user.id,
    },
    {
      title: "Doctor Appointment",
      message: "Annual checkup at City Hospital at 3 PM",
      scheduledAt: new Date(now.getTime() + 172800000), // 2 days from now
      channels: JSON.stringify(["EMAIL", "TELEGRAM", "WHATSAPP"]),
      userId: premiumUser.id,
    },
  ];

  for (const reminder of sampleReminders) {
    await prisma.reminder.create({ data: reminder });
  }
  console.log(`Created ${sampleReminders.length} sample reminders`);

  // Create system settings
  await prisma.systemSetting.upsert({
    where: { key: "app_name" },
    update: { value: "PingMe" },
    create: { key: "app_name", value: "PingMe" },
  });

  await prisma.systemSetting.upsert({
    where: { key: "max_reminders_free_tier" },
    update: { value: "50" },
    create: { key: "max_reminders_free_tier", value: "50" },
  });

  console.log("Created system settings");
  console.log("Seeding completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  subscriptionTier: string;
}

export interface ReminderWithUser {
  id: string;
  title: string;
  message: string;
  scheduledAt: Date;
  channels: string[];
  status: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  user?: {
    id: string;
    name: string | null;
    email: string;
  };
}

export interface DashboardStats {
  totalReminders: number;
  sentReminders: number;
  pendingReminders: number;
  failedReminders: number;
  remindersThisMonth: number;
  monthlyLimit: number;
  subscriptionTier: string;
}

export interface AdminStats {
  totalUsers: number;
  totalReminders: number;
  sentReminders: number;
  pendingReminders: number;
  failedReminders: number;
  freeUsers: number;
  premiumUsers: number;
}

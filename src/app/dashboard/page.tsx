"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

interface Reminder {
  id: string;
  title: string;
  message: string;
  scheduledAt: string;
  channels: string[];
  status: string;
  createdAt: string;
}

interface DashboardData {
  reminders: Reminder[];
  stats: {
    totalReminders: number;
    sentReminders: number;
    pendingReminders: number;
    failedReminders: number;
    remindersThisMonth: number;
    monthlyLimit: number;
    subscriptionTier: string;
  };
}

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  role: string;
  subscriptionTier: string;
  whatsappNumber: string | null;
  telegramChatId: string | null;
  remindersSent: number;
  createdAt: string;
}

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [activeTab, setActiveTab] = useState<"reminders" | "profile">("reminders");
  const [formData, setFormData] = useState({
    title: "",
    message: "",
    scheduledAt: "",
    channels: [] as string[],
  });
  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  // Profile state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileForm, setProfileForm] = useState({
    name: "",
    whatsappNumber: "",
    telegramChatId: "",
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchDashboardData();
      fetchProfile();
    }
  }, [status]);

  const fetchDashboardData = async () => {
    try {
      const [remindersRes, statsRes] = await Promise.all([
        fetch("/api/reminders"),
        fetch("/api/reminders/stats"),
      ]);

      const remindersData = await remindersRes.json();
      const statsData = statsRes.json ? await statsRes.json() : { stats: null };

      setData({
        reminders: remindersData.reminders || [],
        stats: statsData.stats || {
          totalReminders: 0,
          sentReminders: 0,
          pendingReminders: 0,
          failedReminders: 0,
          remindersThisMonth: 0,
          monthlyLimit: 50,
          subscriptionTier: "FREE",
        },
      });
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/user/profile");
      const data = await res.json();
      if (data.user) {
        setProfile(data.user);
        setProfileForm({
          name: data.user.name || "",
          whatsappNumber: data.user.whatsappNumber || "",
          telegramChatId: data.user.telegramChatId || "",
        });
      }
    } catch (error) {
      console.error("Failed to fetch profile:", error);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormLoading(true);

    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          message: formData.message,
          scheduledAt: formData.scheduledAt,
          channels: formData.channels,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        setFormError(result.error || "Failed to create reminder");
        return;
      }

      setShowCreateForm(false);
      setFormData({ title: "", message: "", scheduledAt: "", channels: [] });
      fetchDashboardData();
    } catch (err) {
      setFormError("An error occurred. Please try again.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    if (!confirm("Are you sure you want to delete this reminder?")) return;

    try {
      await fetch(`/api/reminders/${id}`, { method: "DELETE" });
      fetchDashboardData();
    } catch (error) {
      console.error("Failed to delete reminder:", error);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileMessage("");

    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileForm.name,
          whatsappNumber: profileForm.whatsappNumber || null,
          telegramChatId: profileForm.telegramChatId || null,
        }),
      });

      if (res.ok) {
        setProfileMessage("Profile updated successfully!");
        fetchProfile();
      } else {
        const err = await res.json();
        setProfileMessage("Error: " + (err.error || "Failed to update"));
      }
    } catch (error) {
      setProfileMessage("Error: Failed to update profile");
    } finally {
      setProfileLoading(false);
    }
  };

  const toggleChannel = (channel: string) => {
    setFormData((prev) => ({
      ...prev,
      channels: prev.channels.includes(channel)
        ? prev.channels.filter((c) => c !== channel)
        : [...prev.channels, channel],
    }));
  };

  const user = session?.user as any;
  const isPremium = user?.subscriptionTier === "PREMIUM";
  const monthlyLimit = isPremium ? "Unlimited" : "50";
  const remindersThisMonth = data?.stats?.remindersThisMonth || 0;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "SENT":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 rounded-full">
            Sent
          </span>
        );
      case "PENDING":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 rounded-full">
            Pending
          </span>
        );
      case "FAILED":
        return (
          <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 rounded-full">
            Failed
          </span>
        );
      default:
        return null;
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage your reminders and profile settings
          </p>
        </div>
        {activeTab === "reminders" && (
          <button
            onClick={() => setShowCreateForm(true)}
            className="px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
          >
            + New Reminder
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 mb-8 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab("reminders")}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === "reminders"
              ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          }`}
        >
          📋 Reminders
        </button>
        <button
          onClick={() => setActiveTab("profile")}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === "profile"
              ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          }`}
        >
          👤 Profile Settings
        </button>
      </div>

      {/* Reminders Tab */}
      {activeTab === "reminders" && (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Total Reminders</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {data?.stats?.totalReminders || 0}
                  </p>
                </div>
                <span className="text-3xl">📋</span>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Sent</p>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {data?.stats?.sentReminders || 0}
                  </p>
                </div>
                <span className="text-3xl">✅</span>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Pending</p>
                  <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                    {data?.stats?.pendingReminders || 0}
                  </p>
                </div>
                <span className="text-3xl">⏳</span>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 p-6 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Monthly Usage ({monthlyLimit})
                  </p>
                  <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                    {remindersThisMonth}
                  </p>
                </div>
                <span className="text-3xl">📊</span>
              </div>
              {!isPremium && (
                <div className="mt-2">
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-indigo-600 h-2 rounded-full transition-all"
                      style={{
                        width: `${Math.min(
                          (remindersThisMonth / 50) * 100,
                          100
                        )}%`,
                      }}
                    ></div>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {50 - remindersThisMonth} reminders remaining this month
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Create Reminder Modal */}
          {showCreateForm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    Create New Reminder
                  </h2>
                  <button
                    onClick={() => setShowCreateForm(false)}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleCreateReminder} className="space-y-5">
                  {formError && (
                    <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg text-sm">
                      {formError}
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      placeholder="Meeting with team"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Message
                    </label>
                    <textarea
                      required
                      value={formData.message}
                      onChange={(e) =>
                        setFormData({ ...formData, message: e.target.value })
                      }
                      rows={3}
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      placeholder="Don't forget to bring the presentation slides"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Date & Time
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={formData.scheduledAt}
                      onChange={(e) =>
                        setFormData({ ...formData, scheduledAt: e.target.value })
                      }
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Delivery Channels
                    </label>
                    <div className="space-y-2">
                      <label className="flex items-center space-x-3 p-3 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.channels.includes("EMAIL")}
                          onChange={() => toggleChannel("EMAIL")}
                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 rounded"
                        />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          📧 Email
                        </span>
                      </label>
                      <label className="flex items-center space-x-3 p-3 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.channels.includes("TELEGRAM")}
                          onChange={() => toggleChannel("TELEGRAM")}
                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 rounded"
                        />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          ✈️ Telegram
                        </span>
                      </label>
                      <label
                        className={`flex items-center space-x-3 p-3 border rounded-lg cursor-pointer ${
                          !isPremium
                            ? "border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 opacity-60 cursor-not-allowed"
                            : "border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={formData.channels.includes("WHATSAPP")}
                          onChange={() => toggleChannel("WHATSAPP")}
                          disabled={!isPremium}
                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 rounded"
                        />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          💬 WhatsApp{" "}
                          {!isPremium && (
                            <span className="text-xs text-amber-600 dark:text-amber-400 ml-1">
                              (Premium only)
                            </span>
                          )}
                        </span>
                      </label>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={formLoading || formData.channels.length === 0}
                    className="w-full py-2.5 px-4 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {formLoading ? "Creating..." : "Create Reminder"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Reminders List */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Your Reminders
                </h2>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setViewMode("list")}
                    className={`px-3 py-1.5 text-sm rounded-lg ${
                      viewMode === "list"
                        ? "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300"
                        : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    📋 List
                  </button>
                  <button
                    onClick={() => setViewMode("calendar")}
                    className={`px-3 py-1.5 text-sm rounded-lg ${
                      viewMode === "calendar"
                        ? "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300"
                        : "text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    📅 Calendar
                  </button>
                </div>
              </div>
            </div>

            {data?.reminders && data.reminders.length > 0 ? (
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {data.reminders.map((reminder) => (
                  <div
                    key={reminder.id}
                    className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h3 className="font-semibold text-gray-900 dark:text-white">
                            {reminder.title}
                          </h3>
                          {getStatusBadge(reminder.status)}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                          {reminder.message}
                        </p>
                        <div className="flex items-center space-x-4 text-xs text-gray-500 dark:text-gray-400">
                          <span>
                            🕐{" "}
                            {format(
                              new Date(reminder.scheduledAt),
                              "MMM d, yyyy 'at' h:mm a"
                            )}
                          </span>
                          <span>
                            📡 {reminder.channels.join(", ")}
                          </span>
                        </div>
                      </div>
                      <div className="flex space-x-2 ml-4">
                        {reminder.status === "PENDING" && (
                          <button
                            onClick={() => handleDeleteReminder(reminder.id)}
                            className="px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center">
                <span className="text-5xl mb-4 block">🔔</span>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  No reminders yet
                </h3>
                <p className="text-gray-500 dark:text-gray-400 mb-6">
                  Create your first reminder to get started
                </p>
                <button
                  onClick={() => setShowCreateForm(true)}
                  className="px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  Create Your First Reminder
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Profile Settings Tab */}
      {activeTab === "profile" && (
        <div className="max-w-2xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
              Profile Settings
            </h2>

            {profileMessage && (
              <div className={`mb-4 px-4 py-3 rounded-lg text-sm ${
                profileMessage.startsWith("Error")
                  ? "bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
                  : "bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300"
              }`}>
                {profileMessage}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={profile?.email || ""}
                  disabled
                  className="w-full px-4 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700/50 dark:text-gray-400 rounded-lg cursor-not-allowed bg-gray-50"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Email cannot be changed
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  ✈️ Telegram Chat ID
                </label>
                <input
                  type="text"
                  value={profileForm.telegramChatId}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, telegramChatId: e.target.value })
                  }
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="e.g. 123456789"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Your Telegram chat ID (get it from @userinfobot)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  💬 WhatsApp Number
                </label>
                <input
                  type="text"
                  value={profileForm.whatsappNumber}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, whatsappNumber: e.target.value })
                  }
                  className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="e.g. +1234567890"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Your WhatsApp number with country code (e.g. +1234567890)
                </p>
              </div>

              <div className="pt-2">
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 mb-4">
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Account Info
                  </h4>
                  <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                    <p>Role: <span className="font-medium">{profile?.role}</span></p>
                    <p>Plan: <span className="font-medium">{profile?.subscriptionTier}</span></p>
                    <p>Reminders Sent: <span className="font-medium">{profile?.remindersSent}</span></p>
                    <p>Joined: <span className="font-medium">{profile?.createdAt ? format(new Date(profile.createdAt), "MMM d, yyyy") : "N/A"}</span></p>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={profileLoading}
                className="w-full py-2.5 px-4 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {profileLoading ? "Saving..." : "Save Profile Settings"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

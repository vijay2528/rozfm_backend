const express = require('express');
const router = express.Router();

const AdminDashboardController = require('../controllers/admin/dashboardController');
const AdminUserController = require('../controllers/admin/userController');
const AdminContentController = require('../controllers/admin/contentController');
const AdminCategoryController = require('../controllers/admin/categoryController');
const AdminBannerController = require('../controllers/admin/bannerController');
const AdminMonetizationController = require('../controllers/admin/monetizationController');
const AdminModerationController = require('../controllers/admin/moderationController');
const AdminSettingsController = require('../controllers/admin/settingsController');
const AdminLanguageController = require('../controllers/admin/languageController');
const AdminRoleController = require('../controllers/admin/roleController');
const AdminBackupController = require('../controllers/admin/backupController');
const AdminAuthController = require('../controllers/admin/authController');
const AdminLocationController = require('../controllers/admin/locationController');
const AdminStreakSettingsController = require('../controllers/admin/streakSettingsController');
const AdminStoryAnalyticsController = require('../controllers/admin/storyAnalyticsController');
const AdminCreatorController = require('../controllers/admin/creatorController');
const AdminWithdrawalController = require('../controllers/admin/withdrawalController');
const AdminCreatorAnalyticsController = require('../controllers/admin/creatorAnalyticsController');
const AdminCreatorWithdrawalController = require('../controllers/admin/creatorWithdrawalController');
const AdminPublishedStoriesController = require('../controllers/admin/publishedStoriesController');
const AdminRevenueShareController = require('../controllers/admin/revenueShareController');
const AdminAdRewardSettingsController = require('../controllers/admin/adRewardSettingsController');
const AdRewardController = require('../controllers/adRewardController');
const AdminMembershipPlanController = require('../controllers/admin/membershipPlanController');
const AdminMembershipUserController = require('../controllers/admin/membershipUserController');
const AdminCouponController = require('../controllers/admin/couponController');
const AdminCoinTransactionController = require('../controllers/admin/coinTransactionController');
const AdminRecommendationController = require('../controllers/admin/recommendationController');
const AdminReportController = require('../controllers/admin/reportController');
const AdminNotificationController = require('../controllers/admin/notificationController');
const AdminPaymentController = require('../controllers/admin/paymentController');
const AdminPremiumAnalyticsController = require('../controllers/admin/premiumAnalyticsController');

const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const upload = require('../middleware/uploadMiddleware');

// ── 0. Public Admin Auth Endpoints ───────────────────────────────────────────
router.post('/login', AdminAuthController.login);
router.post('/auth/login', AdminAuthController.login);

// Public / App User Ad Reward Endpoints (Accessible without admin privileges)
router.get('/ad-reward-settings', authMiddleware.optional, AdminAdRewardSettingsController.getSettings);
router.post('/ad-reward-settings/watch', authMiddleware, AdRewardController.watch);

// Protect subsequent admin routes with authentication & admin privilege check
router.use(authMiddleware);
router.use(adminMiddleware);

// ── Protected Admin Auth Endpoints ──────────────────────────────────────────
router.post('/logout', AdminAuthController.logout);
router.post('/auth/logout', AdminAuthController.logout);

// ── 1. Admin Dashboard & Analytics ───────────────────────────────────────────
router.get('/overview', AdminDashboardController.getOverview);
router.get('/dashboard/overview', AdminDashboardController.getOverview);
router.get('/realtime-analytics', AdminDashboardController.getRealtimeAnalytics);
router.get('/real-time-analytics', AdminDashboardController.getRealtimeAnalytics);
router.get('/dashboard/realtime', AdminDashboardController.getRealtimeAnalytics);
router.get('/dashboard/real-time', AdminDashboardController.getRealtimeAnalytics);
router.get('/analytics/realtime', AdminDashboardController.getRealtimeAnalytics);
router.get('/dashboard', AdminDashboardController.index);
router.get('/story-analytics', AdminStoryAnalyticsController.getStoryAnalytics);
router.get('/stories/analytics', AdminStoryAnalyticsController.getStoryAnalytics);
router.get('/analytics/stories', AdminStoryAnalyticsController.getStoryAnalytics);

// ── 2. User Management ────────────────────────────────────────────────────────
router.get('/users', AdminUserController.index);
router.get('/users/export', AdminUserController.exportUsers);
router.get('/users/export-csv', AdminUserController.exportUsers);
router.get('/users/:id', AdminUserController.show);
router.get('/users/:id/overview', AdminUserController.getOverview);
router.get('/users/:id/wallet-transactions', AdminUserController.getWalletTransactions);
router.get('/users/:id/listening-history', AdminUserController.getListeningHistory);
router.get('/users/:id/unlock-episode-history', AdminUserController.getUnlockEpisodeHistory);
router.get('/users/:id/premium-status', AdminUserController.getPremiumStatus);
router.get('/users/:id/devices', AdminUserController.getDevices);
router.get('/users/:id/reports', AdminUserController.getReports);
router.post('/users', AdminUserController.store);
router.put('/users/:id', AdminUserController.update);
router.post('/users/:id', AdminUserController.update);
router.delete('/users/:id', AdminUserController.destroy);
router.post('/users/:id/wallet', AdminUserController.updateWallet);
router.post('/users/:id/subscription', AdminUserController.assignSubscription);
router.post('/users/:id/assign-plan', AdminUserController.assignSubscription);

// ── 3. Content Management (Stories & Episode Management) ───────────────────────────────
router.get('/stories', AdminContentController.listStories);
router.get('/stories/:id', AdminContentController.showStory);
router.post('/stories', upload.storyMedia, AdminContentController.storeStory);
router.put('/stories/:id', upload.storyMedia, AdminContentController.updateStory);
router.post('/stories/:id', upload.storyMedia, AdminContentController.updateStory);
router.put('/stories/:id/status', AdminContentController.updateStoryStatus);
router.post('/stories/:id/status', AdminContentController.updateStoryStatus);
router.delete('/stories/:id', AdminContentController.deleteStory);
// Story approval actions
router.post('/stories/:id/approve', AdminPublishedStoriesController.approve);
router.put('/stories/:id/approve', AdminPublishedStoriesController.approve);
router.post('/stories/:id/reject', AdminPublishedStoriesController.reject);
router.put('/stories/:id/reject', AdminPublishedStoriesController.reject);
router.post('/stories/:id/approval-status', AdminPublishedStoriesController.updateApprovalStatus);
router.put('/stories/:id/approval-status', AdminPublishedStoriesController.updateApprovalStatus);
router.get('/episodes', AdminContentController.listEpisodes);
router.get('/episodes/:id', AdminContentController.showEpisode);
router.post('/episodes', upload.episodeMedia, AdminContentController.storeEpisode);

// Multiple Episodes upload for a Story (Story Details Section)
router.post('/stories/:id/episodes', upload.episodeMedia, AdminContentController.storeMultipleEpisodes);
router.post('/stories/:id/episodes/bulk', upload.episodeMedia, AdminContentController.storeMultipleEpisodes);
router.post('/stories/:id/episodes/batch', upload.episodeMedia, AdminContentController.storeMultipleEpisodes);
router.post('/episodes/bulk', upload.episodeMedia, AdminContentController.storeMultipleEpisodes);
router.post('/episodes/batch', upload.episodeMedia, AdminContentController.storeMultipleEpisodes);
router.put('/episodes/:id', upload.episodeMedia, AdminContentController.updateEpisode);
router.post('/episodes/:id', upload.episodeMedia, AdminContentController.updateEpisode);
router.delete('/episodes/:id', AdminContentController.deleteEpisode);

// ── 4. Category Management ───────────────────────────────────────────────────
router.get('/categories', AdminCategoryController.index);
router.post('/categories', upload.single('image'), AdminCategoryController.store);
router.put('/categories/:id', upload.single('image'), AdminCategoryController.update);
router.post('/categories/:id', upload.single('image'), AdminCategoryController.update);
router.delete('/categories/:id', AdminCategoryController.destroy);

// ── 5. Banners Management ────────────────────────────────────────────────────
router.get('/banners', AdminBannerController.index);
router.get('/banners/:id', AdminBannerController.show);
router.post('/banners', upload.single('image'), AdminBannerController.store);
router.put('/banners/:id', upload.single('image'), AdminBannerController.update);
router.post('/banners/:id', upload.single('image'), AdminBannerController.update);
router.delete('/banners/:id', AdminBannerController.destroy);

// ── 6. Monetization & Financials ─────────────────────────────────────────────
router.get('/plans', AdminMonetizationController.listPlans);
router.post('/plans', AdminMonetizationController.storePlan);
router.put('/plans/:id', AdminMonetizationController.updatePlan);
router.delete('/plans/:id', AdminMonetizationController.deletePlan);

// ── Coins & Premium > Premium Analytics ──────────────────────────────────────
router.get('/premium-analytics', AdminPremiumAnalyticsController.getAnalytics);
router.get('/coins-premium/analytics', AdminPremiumAnalyticsController.getAnalytics);
router.get('/coins-premium/premium-analytics', AdminPremiumAnalyticsController.getAnalytics);

// ── 6a. Membership Plans CRUD ─────────────────────────────────────────────────
router.get('/membership-plans', AdminMembershipPlanController.index);
router.get('/membership-plans/:id', AdminMembershipPlanController.show);
router.post('/membership-plans', AdminMembershipPlanController.store);
router.put('/membership-plans/:id', AdminMembershipPlanController.update);
router.post('/membership-plans/:id', AdminMembershipPlanController.update);
router.delete('/membership-plans/:id', AdminMembershipPlanController.destroy);

// ── 6b. Membership Users & Subscriptions ──────────────────────────────────────
router.get('/membership-users', AdminMembershipUserController.index);
router.get('/membership/users', AdminMembershipUserController.index);
router.get('/subscriptions', AdminMembershipUserController.index);
router.post('/membership-users', AdminMembershipUserController.grant);
router.post('/membership-users/:id/cancel', AdminMembershipUserController.cancel);
router.put('/membership-users/:id/cancel', AdminMembershipUserController.cancel);

router.get('/coin-packs', AdminMonetizationController.listPacks);
router.get('/coin-packs/:id', AdminMonetizationController.showPack);
router.post('/coin-packs', AdminMonetizationController.storePack);
router.put('/coin-packs/:id', AdminMonetizationController.updatePack);
router.post('/coin-packs/:id', AdminMonetizationController.updatePack);
router.delete('/coin-packs/:id', AdminMonetizationController.deletePack);

router.get('/transactions', AdminMonetizationController.listTransactions);

// ── Payment Management (Razorpay, Transactions, Failed Payments, Revenue Reports) ──
router.get('/payments/dashboard', AdminPaymentController.getPaymentDashboard);
router.get('/payment/dashboard', AdminPaymentController.getPaymentDashboard);
router.get('/payment-dashboard', AdminPaymentController.getPaymentDashboard);
router.get('/payments/razorpay', AdminPaymentController.getRazorpayDashboard);
router.get('/payment/razorpay', AdminPaymentController.getRazorpayDashboard);
router.get('/payments/transactions', AdminPaymentController.listTransactions);
router.get('/payment/transactions', AdminPaymentController.listTransactions);
router.get('/payments/failed', AdminPaymentController.listFailedPayments);
router.get('/payment/failed', AdminPaymentController.listFailedPayments);
router.get('/payments/revenue-reports', AdminPaymentController.getRevenueReports);
router.get('/payment/revenue-reports', AdminPaymentController.getRevenueReports);

// ── 7. Content Moderation (Reviews & Comments) ───────────────────────────────
router.get('/reviews', AdminModerationController.listReviews);
router.delete('/reviews/:id', AdminModerationController.deleteReview);
router.get('/comments', AdminModerationController.listComments);
router.delete('/comments/:id', AdminModerationController.deleteComment);

// ── 8. Notifications & System Settings ───────────────────────────────────────
router.get('/settings/general', AdminSettingsController.getGeneralSettings);
router.put('/settings/general', AdminSettingsController.updateGeneralSettings);
router.post('/settings/general', AdminSettingsController.updateGeneralSettings);
router.get('/settings/storage', AdminSettingsController.getStorageSettings);
router.put('/settings/storage', AdminSettingsController.updateStorageSettings);
router.post('/settings/storage', AdminSettingsController.updateStorageSettings);
// Payment Keys Settings
router.get('/settings/payment-keys/export', AdminSettingsController.exportPaymentKeys);
router.get('/settings/payment-keys', AdminSettingsController.getPaymentKeys);
router.get('/settings/payment-keys/:id', AdminSettingsController.getPaymentKeyById);
router.put('/settings/payment-keys/:id', AdminSettingsController.updatePaymentKey);
router.post('/settings/payment-keys/:id', AdminSettingsController.updatePaymentKey);
router.post('/settings/payment-keys', AdminSettingsController.updatePaymentKey);
// Maintenance Mode Settings
router.get('/settings/maintenance', AdminSettingsController.getMaintenanceSettings);
router.put('/settings/maintenance', AdminSettingsController.updateMaintenanceSettings);
router.post('/settings/maintenance', AdminSettingsController.updateMaintenanceSettings);
// Security Policy Settings
router.get('/settings/security', AdminSettingsController.getSecuritySettings);
router.put('/settings/security', AdminSettingsController.updateSecuritySettings);
router.post('/settings/security', AdminSettingsController.updateSecuritySettings);
router.get('/settings', AdminSettingsController.getSettings);
router.post('/settings', AdminSettingsController.updateSettings);
router.get('/streak-settings', AdminStreakSettingsController.getSettings);
router.post('/streak-settings', AdminStreakSettingsController.updateSettings);
router.put('/streak-settings', AdminStreakSettingsController.updateSettings);
router.get('/streak-rewards', AdminStreakSettingsController.listStreakRewards);
router.get('/streak-rewards/list', AdminStreakSettingsController.listStreakRewards);
router.post('/streak-rewards', AdminStreakSettingsController.updateSettings);
router.put('/streak-rewards/:id', AdminStreakSettingsController.updateStreakReward);
// router.post('/notifications/send', AdminSettingsController.sendNotification); // Handled by AdminNotificationController.sendPush

router.post('/faqs', AdminSettingsController.storeFaq);
router.put('/faqs/:id', AdminSettingsController.updateFaq);
router.delete('/faqs/:id', AdminSettingsController.deleteFaq);

// ── 9. Language Management ───────────────────────────────────────────────────
router.get('/languages', AdminLanguageController.index);

// ── 10. User Roles & Permissions Management ──────────────────────────────────
router.get('/roles/permissions', AdminRoleController.permissions);
router.get('/roles', AdminRoleController.index);
router.get('/roles/:id', AdminRoleController.show);
router.post('/roles', AdminRoleController.store);
router.put('/roles/:id', AdminRoleController.update);
router.delete('/roles/:id', AdminRoleController.destroy);

// ── 10.1 Backup & Restore Management ─────────────────────────────────────────
router.get('/backups', AdminBackupController.index);
router.get('/backups/:id', AdminBackupController.show);
router.post('/backups', AdminBackupController.create);
router.post('/backups/:id/restore', AdminBackupController.restore);
router.get('/backups/:id/download', AdminBackupController.download);
router.delete('/backups/:id', AdminBackupController.destroy);

// ── 11. Location Management (Countries, States, Cities) ──────────────────────
router.get('/countries', AdminLocationController.listCountries);
router.post('/countries', AdminLocationController.storeCountry);
router.put('/countries/:id', AdminLocationController.updateCountry);
router.delete('/countries/:id', AdminLocationController.deleteCountry);

router.get('/states', AdminLocationController.listStates);
router.post('/states', AdminLocationController.storeState);
router.put('/states/:id', AdminLocationController.updateState);
router.delete('/states/:id', AdminLocationController.deleteState);

router.get('/cities', AdminLocationController.listCities);
router.post('/cities', AdminLocationController.storeCity);
router.put('/cities/:id', AdminLocationController.updateCity);
router.delete('/cities/:id', AdminLocationController.deleteCity);

// ── 12. Creator Management ───────────────────────────────────────────────────
router.get('/creators', AdminCreatorController.index);

// Creator Analytics — must be declared BEFORE /creators/:id to avoid param capture
router.get('/creators/analytics', AdminCreatorAnalyticsController.getAnalytics);

// Creator Sub-Resources (Tabs on Creator Profile: Analytics, Wallet, Withdrawals, Stories, Rev Share)
router.get('/creators/:id/analytics', AdminCreatorController.getAnalytics);
router.get('/creators/:id/wallet', AdminCreatorController.getWallet);
router.get('/creators/:id/withdrawals', AdminCreatorController.getWithdrawals);
router.get('/creators/:id/published-stories', AdminCreatorController.getPublishedStories);
router.get('/creators/:id/pending-stories', AdminCreatorController.getPendingStories);
router.get('/creators/:id/stories', AdminCreatorController.getPublishedStories);
router.get('/creators/:id/revenue-share', AdminCreatorController.getRevenueShare);
router.put('/creators/:id/revenue-share', AdminCreatorController.updateRevenueShare);
router.post('/creators/:id/revenue-share', AdminCreatorController.updateRevenueShare);

router.get('/creators/:id', AdminCreatorController.show);
router.post('/creators', upload.single('avatar'), AdminCreatorController.store);
router.post('/creators/invite', AdminCreatorController.store);
router.put('/creators/:id', upload.single('avatar'), AdminCreatorController.update);
router.post('/creators/:id', upload.single('avatar'), AdminCreatorController.update);
router.put('/creators/:id/status', AdminCreatorController.updateStatus);
router.post('/creators/:id/status', AdminCreatorController.updateStatus);
router.delete('/creators/:id', AdminCreatorController.destroy);

// ── 14. Creator Withdrawal Management ───────────────────────────────────────
// List & detail
router.get('/creator-withdrawals', AdminCreatorWithdrawalController.index);
router.get('/creator-withdrawals/:id', AdminCreatorWithdrawalController.show);
// Generic process action (approve / paid / rejected / pending)
router.put('/creator-withdrawals/:id', AdminCreatorWithdrawalController.processWithdrawal);
router.post('/creator-withdrawals/:id', AdminCreatorWithdrawalController.processWithdrawal);
router.put('/creator-withdrawals/:id/action', AdminCreatorWithdrawalController.processWithdrawal);
router.post('/creator-withdrawals/:id/action', AdminCreatorWithdrawalController.processWithdrawal);
// Shortcut approve & reject endpoints
router.post('/creator-withdrawals/:id/approve', AdminCreatorWithdrawalController.approve);
router.put('/creator-withdrawals/:id/approve', AdminCreatorWithdrawalController.approve);
router.post('/creator-withdrawals/:id/reject', AdminCreatorWithdrawalController.reject);
router.put('/creator-withdrawals/:id/reject', AdminCreatorWithdrawalController.reject);

// ── 15. Withdrawal Management (all writers) ─────────────────────────────────
router.get('/withdrawals', AdminWithdrawalController.index);
router.get('/withdrawals/:id', AdminWithdrawalController.show);
router.put('/withdrawals/:id', AdminWithdrawalController.processWithdrawal);
router.post('/withdrawals/:id', AdminWithdrawalController.processWithdrawal);
router.post('/withdrawals/:id/action', AdminWithdrawalController.processWithdrawal);
router.put('/withdrawals/:id/action', AdminWithdrawalController.processWithdrawal);
router.delete('/withdrawals/:id', AdminWithdrawalController.destroy);

// ── 19. Ad Reward Settings (Admin Management) ──────────────────────────────
router.put('/ad-reward-settings', AdminAdRewardSettingsController.updateSettings);
router.post('/ad-reward-settings', AdminAdRewardSettingsController.updateSettings);
router.get('/ad-reward-settings/stats', AdminAdRewardSettingsController.getStats);
router.post('/ad-reward-settings/reset-defaults', AdminAdRewardSettingsController.resetDefaults);

// ── 16. Published Stories (is_approved = Approved) ───────────────────────────
router.get('/published-stories', AdminPublishedStoriesController.index);
router.get('/published-stories/:id', AdminPublishedStoriesController.show);

// ── 17. Pending Stories (is_approved = Pending) ──────────────────────────────
router.get('/pending-stories', AdminPublishedStoriesController.pendingStories);
router.get('/pending-stories/:id', AdminPublishedStoriesController.show);

// ── 18. Revenue Share Management (Per-creator revenue split) ───────────────────
router.get('/revenue-shares/export', AdminRevenueShareController.exportData);
router.get('/revenue-share/export', AdminRevenueShareController.exportData);
router.get('/revenue-shares', AdminRevenueShareController.index);
router.get('/revenue-share', AdminRevenueShareController.index);
router.put('/revenue-share/:id', AdminCreatorController.updateRevenueShare);
router.post('/revenue-share/:id', AdminCreatorController.updateRevenueShare);
router.put('/revenue-shares/:id', AdminCreatorController.updateRevenueShare);
router.post('/revenue-shares/:id', AdminCreatorController.updateRevenueShare);

// ── 20. Coupon Code Management ────────────────────────────────────────────────
router.get('/coupons', AdminCouponController.index);
router.get('/coupons/:id', AdminCouponController.show);
router.post('/coupons', AdminCouponController.store);
router.put('/coupons/:id', AdminCouponController.update);
router.post('/coupons/:id', AdminCouponController.update);
router.delete('/coupons/:id', AdminCouponController.destroy);

router.get('/coupon-codes', AdminCouponController.index);
router.get('/coupon-codes/:id', AdminCouponController.show);
router.post('/coupon-codes', AdminCouponController.store);
router.put('/coupon-codes/:id', AdminCouponController.update);
router.post('/coupon-codes/:id', AdminCouponController.update);
router.delete('/coupon-codes/:id', AdminCouponController.destroy);

// ── 21. Coin Transactions Management ──────────────────────────────────────────
router.get('/coin-transactions', AdminCoinTransactionController.index);
router.get('/coin-transactions/:id', AdminCoinTransactionController.show);
router.get('/coins/transactions', AdminCoinTransactionController.index);

// ── 22. Recommendation Lists Management ─────────────────────────────────────
router.get('/recommendations/continue-listening', AdminRecommendationController.continueListening);
router.get('/recommendations/continue', AdminRecommendationController.continueListening);

router.get('/recommendations/trending', AdminRecommendationController.trending);

router.get('/recommendations/new-releases', AdminRecommendationController.newReleases);
router.get('/recommendations/new', AdminRecommendationController.newReleases);

router.get('/recommendations/top-picks', AdminRecommendationController.topPicks);
router.get('/recommendations/top', AdminRecommendationController.topPicks);

router.get('/recommendations/recommended', AdminRecommendationController.recommended);

// ── 23. Reports Section Management ─────────────────────────────────────────
router.get('/reports/revenue', AdminReportController.revenue);
router.get('/reports/users', AdminReportController.users);
router.get('/reports/stories', AdminReportController.stories);
router.get('/reports/listening', AdminReportController.listening);
router.get('/reports/creators', AdminReportController.creators);
router.get('/reports/growth', AdminReportController.growth);
router.get('/reports/export-center', AdminReportController.exportCenter);
router.get('/reports/export', AdminReportController.exportReport);
router.post('/reports/export', AdminReportController.exportReport);

// ── 24. Push Notifications ──────────────────────────────────────────────────
router.post('/notifications/send', AdminNotificationController.sendPush);
router.post('/notifications/push', AdminNotificationController.sendPush);
router.get('/notifications/reach', AdminNotificationController.reach);
router.get('/notifications/history', AdminNotificationController.history);

module.exports = router;

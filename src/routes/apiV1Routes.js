const express = require('express');
const router = express.Router();

const AuthController = require('../controllers/authController');
const MeController = require('../controllers/meController');
const CategoryController = require('../controllers/categoryController');
const ConfigController = require('../controllers/configController');
const BannerController = require('../controllers/bannerController');
const StoryController = require('../controllers/storyController');
const EpisodeController = require('../controllers/episodeController');
const HomeController = require('../controllers/homeController');
const SectionController = require('../controllers/sectionController');
const ReviewController = require('../controllers/reviewController');
const CommentController = require('../controllers/commentController');
const EpisodeCommentController = require('../controllers/episodeCommentController');
const BookmarkController = require('../controllers/bookmarkController');
const WatchHistoryController = require('../controllers/watchHistoryController');
const PlanController = require('../controllers/planController');
const CoinPackController = require('../controllers/coinPackController');
const WalletController = require('../controllers/walletController');
const CoinHistoryController = require('../controllers/coinHistoryController');
const RazorpayController = require('../controllers/razorpayController');
const RazorpaySubscriptionController = require('../controllers/razorpaySubscriptionController');
const RazorpayWebhookController = require('../controllers/razorpayWebhookController');
const PurchaseController = require('../controllers/purchaseController');
const SubscriptionController = require('../controllers/subscriptionController');
const LocationController = require('../controllers/locationController');
const UserController = require('../controllers/userController');
const BankController = require('../controllers/bankController');
const StreakController = require('../controllers/streakController');
const NotificationController = require('../controllers/notificationController');
const LeaderboardController = require('../controllers/leaderboardController');
const AudienceController = require('../controllers/audienceController');
const BadgeController = require('../controllers/badgeController');
const WriterDashboardController = require('../controllers/writerDashboardController');
const WriterWithdrawalController = require('../controllers/writerWithdrawalController');
const WriterEarningsController = require('../controllers/writerEarningsController');
const TrendingController = require('../controllers/trendingController');
const EpisodeAnalyticsController = require('../controllers/episodeAnalyticsController');
const AdRewardController = require('../controllers/adRewardController');
const AdminAdRewardSettingsController = require('../controllers/admin/adRewardSettingsController');
const EpisodeReportController = require('../controllers/episodeReportController');

const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// ── Public Routes ─────────────────────────────────────────────────────────────

// Auth
router.post('/auth/register', AuthController.register);
router.post('/auth/login', AuthController.login);
router.post('/auth/verify-otp', AuthController.verifyOtp);
router.post('/auth/resend-otp', AuthController.resendOtp);
router.post('/resend-otp', AuthController.resendOtp);

// Config, Languages, FAQs & Legal
router.get('/config', ConfigController.show);
router.get('/languages', ConfigController.languages);
router.get('/getlanguages', ConfigController.languages);
router.get('/getlanguage', ConfigController.languages);
router.get('/faqs', ConfigController.faqs);
router.get('/support-faqs', ConfigController.supportFaqs);
router.get('/coin-faqs', ConfigController.coinFaqs);
router.get('/coins/faqs', ConfigController.coinFaqs);
router.get('/faqs/coins', ConfigController.coinFaqs);
router.get('/faqs/coin', ConfigController.coinFaqs);
router.get('/legal/copyright', ConfigController.legalCopyright);
router.get('/legal/privacy', ConfigController.legalPrivacy);
router.get('/legal/terms', ConfigController.legalTerms);
router.get('/legal/security-advice', ConfigController.legalSecurityAdvice);
router.get('/policies', ConfigController.policies);
router.get('/legal-urls', ConfigController.policies);
router.get('/policy-urls', ConfigController.policies);

// Location (Country, State, City)
router.get('/countries', LocationController.getCountries);
router.get('/countries/:id', LocationController.getCountryById);
router.get('/countries/:countryId/states', LocationController.getStates);
router.get('/countries/:countryId/cities', LocationController.getCities);
router.get('/states', LocationController.getStates);
router.get('/states/:id', LocationController.getStateById);
router.get('/states/:stateId/cities', LocationController.getCities);
router.get('/cities', LocationController.getCities);
router.get('/cities/:id', LocationController.getCityById);

// Home, Banners, Plans & Categories
router.get('/home', authMiddleware.optional, HomeController.index);
router.get('/banners', BannerController.index);
router.get('/categories', CategoryController.index);
router.get('/plans', authMiddleware.optional, PlanController.index);
router.get('/coin-packs', authMiddleware.optional, CoinPackController.index);
router.get('/coin_packs', authMiddleware.optional, CoinPackController.index);

// Ad Reward Settings API (Public / Optional Auth for App Users)
router.get('/ads/reward-config', authMiddleware.optional, AdRewardController.config);
router.get('/ad-reward-settings', authMiddleware.optional, AdminAdRewardSettingsController.getSettings);
router.get('/admin/ad-reward-settings', authMiddleware.optional, AdminAdRewardSettingsController.getSettings);

// Leaderboard API (Single endpoint for 3 sections or tab-specific endpoints)
router.get('/leaderboard', authMiddleware.optional, LeaderboardController.index);
router.get('/leaderboard/writers', authMiddleware.optional, LeaderboardController.writers);
router.get('/leaderboard/stories', authMiddleware.optional, LeaderboardController.stories);
router.get('/leaderboard/listeners', authMiddleware.optional, LeaderboardController.listeners);

// Trending API (Public — my_ranking section is null for unauthenticated users)
router.get('/trending', authMiddleware.optional, TrendingController.index);
router.get('/trending/stories', TrendingController.trendingStories);
router.get('/trending/fast-growing', TrendingController.fastGrowing);

// Section Drill-downs
router.get('/sections/trending', SectionController.trending);
router.get('/sections/popular', SectionController.popular);
router.get('/sections/top-rated', SectionController.topRated);
router.get('/sections/top-picks', SectionController.topPicks);

// Stories & Episodes Details (Public)
router.get('/stories', StoryController.index);
router.get('/stories/:id', authMiddleware.optional, StoryController.show);
router.post('/stories/:id/share', authMiddleware.optional, StoryController.share);
router.get('/stories/:storyId/episodes', authMiddleware.optional, EpisodeController.index);
router.get('/episodes', authMiddleware.optional, EpisodeController.index);
router.get('/stories/:id/reviews', ReviewController.index);
router.get('/reviews/:id/replies', authMiddleware.optional, ReviewController.replies);
router.get('/stories/:storyId/reviews/:reviewId/replies', authMiddleware.optional, ReviewController.replies);
router.get('/stories/:id/comments', CommentController.index);
router.get('/comments/:id/replies', CommentController.replies);

// Episode Comments (Public — list & replies)
router.get('/episodes/:episodeId/comments', authMiddleware.optional, EpisodeCommentController.index);
router.get('/stories/:storyId/episodes/:episodeId/comments', authMiddleware.optional, EpisodeCommentController.index);
router.get('/episodes/comments', authMiddleware.optional, EpisodeCommentController.index);
router.get('/episodes/:episodeId/comments/:commentId/replies', EpisodeCommentController.replies);

router.get('/episodes/ad-unlock-history', authMiddleware, EpisodeController.adUnlockHistory);
router.get('/episodes/unlock-history', authMiddleware, EpisodeController.adUnlockHistory);
router.get('/episodes/:id', authMiddleware.optional, EpisodeController.show);

// User Profile Details (Public / Optional Auth)
router.get('/users/:id', authMiddleware.optional, UserController.show);
router.get('/users/:id/profile', authMiddleware.optional, UserController.show);
router.get('/users/:id/stories', authMiddleware.optional, UserController.getUserStories);
router.get('/users/:id/reviews', UserController.getUserReviews);
router.get('/users/:id/followers', authMiddleware.optional, UserController.getFollowers);
router.get('/users/:id/following', authMiddleware.optional, UserController.getFollowing);

// Episode Reports (Public / Optional Auth — guest users or logged-in users)
router.post('/episodes/report', authMiddleware.optional, EpisodeReportController.store);
router.post('/report-episode', authMiddleware.optional, EpisodeReportController.store);
router.post('/episodes/:id/report', authMiddleware.optional, EpisodeReportController.store);

// ── Authenticated User Routes ──────────────────────────────────────────────────
router.use(authMiddleware);

// Auth Logout
router.post('/auth/logout', AuthController.logout);

// Profile
router.get('/me', MeController.show);
router.put('/me', upload.single('image'), MeController.update);
router.post('/me', upload.single('image'), MeController.update);

router.get('/user/profile', MeController.show);
router.put('/user/profile', upload.single('image'), MeController.update);
router.post('/user/profile', upload.single('image'), MeController.update);
router.post('/me/device-token', MeController.updateDeviceToken);
router.post('/user/device-token', MeController.updateDeviceToken);

router.post('/user/select-language', MeController.selectLanguage);
router.post('/user/delete-account', MeController.deleteAccount);
router.post('/user/update-phone', MeController.requestPhoneUpdate);
router.post('/user/update-phone/verify', MeController.verifyPhoneUpdate);
router.get('/user/notifications/settings', MeController.getNotificationSettings);
router.post('/user/notifications/settings', MeController.updateNotificationSettings);

// Writer Dashboard API
router.get('/writer/dashboard', WriterDashboardController.index);
router.get('/writer/stories', WriterDashboardController.stories);

// Trending My Ranking (Authenticated)
router.get('/trending/my-ranking', TrendingController.myRanking);

// Episode Analytics API (Authenticated — scoped to writer's own content)
router.get('/analytics/episodes', EpisodeAnalyticsController.index);
router.get('/analytics/episodes/:id', EpisodeAnalyticsController.showEpisode);
router.get('/analytics/stories/:storyId/episodes', EpisodeAnalyticsController.index);

// Watch Ad & Earn Coins API (Authenticated)
router.post('/ads/watch', AdRewardController.watch);
router.post('/ads/watch-ad', AdRewardController.watch);
router.post('/ad-reward-settings/watch', AdRewardController.watch);
router.post('/admin/ad-reward-settings/watch', AdRewardController.watch);
router.get('/ads/history', AdRewardController.history);
router.get('/user/episode-unlock-history', EpisodeController.adUnlockHistory);
router.get('/user/ad-unlock-history', EpisodeController.adUnlockHistory);


// Notifications API
router.get('/notifications', NotificationController.index);
router.get('/notifications/unread-count', NotificationController.unreadCount);
router.post('/notifications/mark-all-read', NotificationController.markAllRead);
router.put('/notifications/mark-all-read', NotificationController.markAllRead);
router.post('/notifications/:id/read', NotificationController.markRead);
router.put('/notifications/:id/read', NotificationController.markRead);
router.delete('/notifications/:id', NotificationController.destroy);
router.delete('/notifications', NotificationController.clearAll);

// User Followers / Following & Audience Statistics
router.get('/user/followers', UserController.getFollowers);
router.get('/user/following', UserController.getFollowing);
router.get('/user/audience-stats', AudienceController.getAudienceStats);
router.get('/audience/stats', AudienceController.getAudienceStats);
router.get('/users/:id/audience-stats', AudienceController.getAudienceStats);

// Writer Badges API
router.get('/user/writer-badges', BadgeController.getBadges);
router.get('/user/badges', BadgeController.getBadges);
router.get('/writer/badges', BadgeController.getBadges);
router.get('/writers/:id/badges', BadgeController.getBadges);
router.get('/badges/writer', BadgeController.getBadges);
router.get('/badges', BadgeController.getBadges);
router.post('/user/writer-badges/claim', BadgeController.claimBadge);

// User Follow / Unfollow
router.post('/users/:id/follow', UserController.follow);
router.post('/user/:id/follow', UserController.follow);
router.post('/users/:id/unfollow', UserController.unfollow);
router.post('/user/:id/unfollow', UserController.unfollow);
router.delete('/users/:id/follow', UserController.unfollow);
router.delete('/user/:id/follow', UserController.unfollow);
router.delete('/users/:id/unfollow', UserController.unfollow);
router.delete('/user/:id/unfollow', UserController.unfollow);
router.post('/users/:id/toggle-follow', UserController.toggleFollow);
router.post('/user/:id/toggle-follow', UserController.toggleFollow);

// User Category Preferences, Reviews & Liked Content
router.get('/user/categories', CategoryController.userPreferences);
router.put('/user/categories', CategoryController.updateUserPreferences);
router.post('/user/categories', CategoryController.updateUserPreferences);
router.get('/user/reviews', ReviewController.userReviews);
router.get('/user/liked-stories', StoryController.likedStories);
router.get('/stories/liked', StoryController.likedStories);

// Story & Episode Creation / Edit (Authenticated)
router.post('/stories', upload.storyMedia, StoryController.store);
router.post('/stories/:id', upload.storyMedia, StoryController.update);

router.post('/episodes', upload.episodeMedia, EpisodeController.store);
router.post('/stories/:storyId/episodes', upload.episodeMedia, EpisodeController.store);

// Interactions & Engagement
router.post('/stories/:id/reviews', ReviewController.store);
router.post('/reviews/:id/replies', ReviewController.storeReply);
router.post('/reviews/:id/reply', ReviewController.storeReply);
router.post('/stories/:storyId/reviews/:reviewId/replies', ReviewController.storeReply);
router.delete('/reviews/:reviewId/replies/:replyId', ReviewController.destroyReply);
router.delete('/review-replies/:id', ReviewController.destroyReply);
router.post('/stories/:id/comments', CommentController.store);
router.post('/comments/:id', CommentController.update);
router.delete('/comments/:id', CommentController.destroy);
router.post('/stories/:id/like', StoryController.toggleLike);
router.post('/stories/:id/share', StoryController.share);
router.post('/comments/:id/like', CommentController.toggleLike);
router.post('/stories/:id/bookmark', BookmarkController.toggle);

// Episode Comments (Authenticated — create, update, delete, like)
router.post('/episodes/:episodeId/comments', EpisodeCommentController.store);
router.put('/episodes/:episodeId/comments/:commentId', EpisodeCommentController.update);
router.post('/episodes/:episodeId/comments/:commentId', EpisodeCommentController.update);
router.delete('/episodes/:episodeId/comments/:commentId', EpisodeCommentController.destroy);
router.post('/episode-comments/:id/like', EpisodeCommentController.toggleLike);
router.get('/bookmarks', BookmarkController.index);

// Watch History & Playback Progress Tracking
router.get('/watch-history', WatchHistoryController.index);
router.post('/watch-history/track', WatchHistoryController.trackProgress);
router.post('/watch-history/track-progress', WatchHistoryController.trackProgress);
router.post('/watch-history/track-minutes', WatchHistoryController.trackMinutes);
router.delete('/watch-history', WatchHistoryController.clear);
router.delete('/watch-history/:id', WatchHistoryController.destroy);

// Episode Reports (Authenticated User Reports Listing)
router.get('/user/episode-reports', EpisodeReportController.myReports);

// Static episode routes MUST come before dynamic :id routes
router.post('/episodes/play-duration', WatchHistoryController.updatePlayDuration);
router.post('/episodes/update-play-duration', WatchHistoryController.updatePlayDuration);
router.post('/episode/play-duration', WatchHistoryController.updatePlayDuration);

// Calculate Coins for unlocking episodes up to episode_no
router.get('/episodes/calculate-coins', authMiddleware.optional, EpisodeController.calculateCoins);
router.post('/episodes/calculate-coins', authMiddleware.optional, EpisodeController.calculateCoins);
router.get('/stories/:storyId/episodes/calculate-coins', authMiddleware.optional, EpisodeController.calculateCoins);
router.post('/stories/:storyId/episodes/calculate-coins', authMiddleware.optional, EpisodeController.calculateCoins);
router.post('/episodes/range-coins', authMiddleware.optional, EpisodeController.calculateCoins);
router.post('/stories/:storyId/episodes/range-coins', authMiddleware.optional, EpisodeController.calculateCoins);

// Dynamic :id routes
router.post('/episodes/:id/track-progress', WatchHistoryController.trackProgress);
router.get('/episodes/:id/progress', WatchHistoryController.getEpisodeProgress);
router.post('/episodes/:id/unlock', EpisodeController.unlock);
router.put('/episodes/:id', upload.episodeMedia, EpisodeController.update);
router.post('/episodes/:id', upload.episodeMedia, EpisodeController.update);
router.get('/stories/:id/progress', WatchHistoryController.getStoryProgress);
router.get('/user/listening-stats', WatchHistoryController.getUserListeningStats);

// Streak & Daily Goal API (My-Streak-Complete-Guide compliant)
router.get('/streak', StreakController.index);
router.get('/user/streak-summary', StreakController.getSummary);

router.get('/listening/today-status', StreakController.getTodayStatus);


router.post('/streak/claim-daily', StreakController.claimDailyReward);
router.post('/rewards/claim-daily', StreakController.claimDailyReward);

router.post('/streak/claim-milestone', StreakController.claimMilestone);
router.post('/rewards/claim-milestone', StreakController.claimMilestone);

router.post('/streak/use-shield', StreakController.useShield);
router.post('/streak/protect-day', StreakController.useShield);
router.get('/streak/shield-status', StreakController.getShieldStatus);

router.get('/user/weekly-activity', StreakController.getWeeklyActivity);

router.get('/streak/next-milestone', StreakController.getNextMilestone);
router.get('/streak/milestones', StreakController.getMilestones);

router.get('/streak/activity', StreakController.getActivityCalendar);
router.get('/user/streak-calendar', StreakController.getActivityCalendar);
router.get('/streak/date-details', StreakController.getDateDetails);

router.get('/user/achievements', StreakController.getAchievements);

// Wallet & Monetization
router.get('/wallet', WalletController.show);
router.post('/wallet/purchase-coins', WalletController.purchase);
router.get('/wallet/daily-claim', WalletController.dailyClaimStatus);
router.post('/wallet/daily-claim', WalletController.dailyClaim);
router.get('/wallet/transactions', WalletController.transactions);

// Coin History (detailed, paginated, filterable)
router.get('/coins/history', CoinHistoryController.index);
router.get('/coin-history', CoinHistoryController.index);
router.get('/wallet/coin-history', CoinHistoryController.index);

// Coin Transaction Detail (by primary ID)
router.get('/coins/history/:id', CoinHistoryController.show);
router.get('/coin-history/:id', CoinHistoryController.show);

// Bank Details
router.get('/user/bank-details', BankController.show);
router.get('/bank-details', BankController.show);
router.post('/user/bank-details', BankController.store);
router.put('/user/bank-details', BankController.store);
router.post('/bank-details', BankController.store);
router.put('/bank-details', BankController.store);
router.delete('/user/bank-details', BankController.destroy);
router.delete('/bank-details', BankController.destroy);

// Payments & Subscriptions
router.post('/payments/razorpay/order', RazorpayController.createOrder);
router.post('/payments/razorpay/verify', RazorpayController.verifyPayment);

// Google Play In-App Purchases & Subscriptions
router.post('/purchases/verify', PurchaseController.verify);
router.post('/payments/google-play/verify', PurchaseController.verify);

// Razorpay Auto-pay Subscriptions
router.post('/plans/subscribe', RazorpaySubscriptionController.createSubscription);
router.post('/payments/razorpay/subscription/verify', RazorpaySubscriptionController.verifySubscription);
router.post('/user/subscription/cancel', RazorpaySubscriptionController.cancelSubscription);
router.post('/subscription/cancel', RazorpaySubscriptionController.cancelSubscription);
router.get('/subscriptions', authMiddleware.optional, SubscriptionController.index);
router.get('/subscription', authMiddleware.optional, SubscriptionController.index);
router.get('/user/subscription', authMiddleware.optional, SubscriptionController.index);
router.get('/user/subscriptions', authMiddleware.optional, SubscriptionController.index);
router.get('/me/subscription', authMiddleware.optional, SubscriptionController.index);
router.get('/subscriptions/history', SubscriptionController.history);
router.get('/subscription/history', SubscriptionController.history);
router.get('/user/subscriptions/history', SubscriptionController.history);
router.get('/user/subscription/history', SubscriptionController.history);
router.get('/user/subscription-history', SubscriptionController.history);
router.get('/plans/history', SubscriptionController.history);
router.post('/subscriptions', SubscriptionController.store);
router.post('/subscription', SubscriptionController.store);
router.post('/user/subscriptions', SubscriptionController.store);

// Writer Earnings Overview & Transactions
router.get('/writer/earnings', WriterEarningsController.getOverview);
router.get('/writer/earnings/overview', WriterEarningsController.getOverview);
router.get('/writer/earnings/breakdown', WriterEarningsController.getOverview);
router.get('/writer/earnings/transactions', WriterEarningsController.getTransactions);

// Writer Withdrawal Requests & Bank Details
router.get('/writer/withdrawals/summary', WriterWithdrawalController.getSummary);
router.get('/writer/withdrawals', WriterWithdrawalController.listWithdrawals);
router.post('/writer/withdrawals', WriterWithdrawalController.requestWithdrawal);
router.get('/writer/bank-details', WriterWithdrawalController.getBankDetails);
router.post('/writer/bank-details', WriterWithdrawalController.saveBankDetails);
router.put('/writer/bank-details', WriterWithdrawalController.saveBankDetails);

module.exports = router;

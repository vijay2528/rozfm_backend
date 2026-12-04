const bcrypt = require('bcryptjs');
const { pool } = require('../../config/db');
const ApiResponse = require('../../utils/apiResponse');
const SubscriptionService = require('../../services/subscriptionService');
const AdUnlockHistoryService = require('../../services/adUnlockHistoryService');

function formatWatchTime(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

async function fetchUserListeningHistory(userId, options = {}) {
  const { limit = null, offset = 0 } = typeof options === 'number' ? { limit: options } : (options || {});
  const limitSql = limit ? ' LIMIT ? OFFSET ?' : '';
  const params = limit ? [userId, limit, offset] : [userId];
  const [rows] = await pool.query(
    `SELECT wh.id, wh.story_id, wh.episode_id,
            s.title, s.title as story_title,
            e.title as episode_title,
            COALESCE(e.episode_number, e.position) as episode_number,
            c.category_name as genre,
            wh.progress_seconds,
            COALESCE(wh.total_seconds_listened, 0) as total_seconds_listened,
            GREATEST(COALESCE(wh.total_seconds_listened, 0), COALESCE(wh.progress_seconds, 0)) as watched_seconds,
            COALESCE(NULLIF(wh.total_duration_seconds, 0), e.duration_seconds, 0) as total_duration_seconds,
            wh.completed,
            COALESCE(wh.last_watched_at, wh.updated_at) as last_played
     FROM watch_histories wh
     LEFT JOIN stories s ON wh.story_id = s.id
     LEFT JOIN episodes e ON wh.episode_id = e.id
     LEFT JOIN categories c ON s.category_id = c.id
     WHERE wh.user_id = ?
     ORDER BY COALESCE(wh.last_watched_at, wh.updated_at) DESC, wh.id DESC${limitSql}`,
    params
  );

  return rows.map((row) => {
    const watchedSeconds = Math.max(0, Number(row.watched_seconds || 0));
    const episodeName = row.episode_title
      || (row.episode_number ? `Episode ${row.episode_number}` : 'N/A');
    return {
      ...row,
      episode_name: episodeName,
      episode_title: episodeName,
      watched_seconds: watchedSeconds,
      watch_time: formatWatchTime(watchedSeconds),
      episodes_played: 1,
    };
  });
}

class UserController {
  /**
   * GET /api/v1/admin/users
   * Paginated list of users with search, role, and is_blocked/status filters
   */
  static async index(req, res) {
    try {
      const { search, role, is_blocked, page = 1, limit = 20 } = req.query;
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const offset = (pageNum - 1) * limitNum;

      // Exclude admin staff/superadmins from general user list
      let whereClauses = [
        '(LOWER(COALESCE(u.role, "")) NOT IN ("admin", "superadmin", "super_admin"))'
      ];
      let queryParams = [];

      if (search) {
        whereClauses.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
        queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }

      if (role && role.toLowerCase() !== 'all') {
        const lowerRole = role.toLowerCase();
        if (lowerRole === 'listener' || lowerRole === 'user') {
          whereClauses.push('(LOWER(COALESCE(u.role, "")) IN ("listener", "user", "") OR u.role IS NULL OR LOWER(COALESCE(u.subscription_type, "")) = "listener")');
        } else if (lowerRole === 'creator' || lowerRole === 'writer') {
          whereClauses.push('(LOWER(COALESCE(u.role, "")) IN ("creator", "writer") OR LOWER(COALESCE(u.subscription_type, "")) IN ("creator", "writer"))');
        } else {
          whereClauses.push('(LOWER(COALESCE(u.role, "")) = ? OR LOWER(COALESCE(u.subscription_type, "")) = ?)');
          queryParams.push(lowerRole, lowerRole);
        }
      }

      if (is_blocked !== undefined && is_blocked !== '') {
        const blockVal = is_blocked === '1' || is_blocked === 'true' || is_blocked === 1;
        whereClauses.push('u.is_blocked = ?');
        queryParams.push(blockVal ? 1 : 0);
      }

      const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

      const [[{ count }]] = await pool.query(`SELECT COUNT(*) as count FROM users u ${whereSql}`, queryParams);

      const [users] = await pool.query(
        `SELECT 
           u.id, u.name, u.email, u.phone, u.country, u.state, u.city, 
           u.subscription_type, u.wallet_balance, u.wallet_balance as coins,
           CASE
             WHEN LOWER(COALESCE(u.role, "")) = "admin" THEN "Admin"
             WHEN LOWER(COALESCE(u.role, "")) = "creator" THEN "Creator"
             ELSE "Listener"
           END as role,
           u.locale, u.is_blocked, u.last_login_at, u.created_at, u.updated_at,
           s.id AS sub_id,
           s.plan_id,
           s.status AS sub_status,
           s.starts_at AS sub_starts_at,
           s.expires_at AS sub_expires_at,
           s.billing_cycle AS sub_billing_cycle,
           s.is_manual AS sub_is_manual,
           s.assigned_by AS sub_assigned_by,
           s.notes AS sub_notes,
           p.name AS plan_name,
           p.price AS plan_price
         FROM users u
         LEFT JOIN (
           SELECT s1.*
           FROM subscriptions s1
           INNER JOIN (
             SELECT user_id, MAX(id) as max_id
             FROM subscriptions
             GROUP BY user_id
           ) s2 ON s1.id = s2.max_id
         ) s ON u.id = s.user_id
         LEFT JOIN purchase_plans p ON s.plan_id = p.id
         ${whereSql}
         ORDER BY u.created_at DESC
         LIMIT ? OFFSET ?`,
        [...queryParams, limitNum, offset]
      );

      const formattedUsers = users.map((u) => {
        const expiresAtDate = u.sub_expires_at ? new Date(u.sub_expires_at) : null;
        const now = new Date();
        const isExpired = expiresAtDate && expiresAtDate < now;
        const daysRemaining = expiresAtDate ? Math.max(0, Math.ceil((expiresAtDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))) : 0;

        const isVip = (u.subscription_type === 'vip' || u.subscription_type === 'premium') && !isExpired;
        const isManual = Boolean(u.sub_is_manual || u.sub_assigned_by === 'admin');

        const planName = u.plan_name || (isVip ? 'VIP' : 'Free');
        const planDisplay = isVip ? (u.plan_name || 'VIP') : (u.subscription_type || 'free');

        return {
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          country: u.country,
          state: u.state,
          city: u.city,
          subscription_type: u.subscription_type || 'free',
          plan: planDisplay,
          plan_name: u.plan_name || null,
          plan_id: u.plan_id || null,
          is_manual_subscription: isManual,
          assigned_by: u.sub_assigned_by || (isManual ? 'admin' : 'user'),
          subscription_source: isManual ? 'Admin Manual' : (u.sub_id ? 'In-App Purchase' : 'None'),
          subscription_status: u.sub_status || (isVip ? 'active' : 'free'),
          subscription_notes: u.sub_notes || null,
          subscription_expires_at: u.sub_expires_at || null,
          days_remaining: daysRemaining,
          subscription: u.sub_id ? {
            id: u.sub_id,
            plan_id: u.plan_id,
            plan_name: u.plan_name || 'VIP Plan',
            status: isExpired ? 'expired' : (u.sub_status || 'active'),
            is_manual: isManual,
            assigned_by: u.sub_assigned_by || (isManual ? 'admin' : 'user'),
            notes: u.sub_notes || null,
            starts_at: u.sub_starts_at,
            expires_at: u.sub_expires_at,
            days_remaining: daysRemaining,
            billing_cycle: u.sub_billing_cycle || 'monthly',
          } : null,
          wallet_balance: u.wallet_balance,
          coins: u.coins,
          role: u.role,
          locale: u.locale,
          is_blocked: u.is_blocked,
          last_login_at: u.last_login_at,
          created_at: u.created_at,
          updated_at: u.updated_at,
        };
      });

      return ApiResponse.success(res, {
        users: formattedUsers,
        data: formattedUsers,
        pagination: {
          total: count,
          page: pageNum,
          limit: limitNum,
          total_pages: Math.ceil(count / limitNum),
        },
      });
    } catch (error) {
      console.error('Admin List Users Error:', error);
      return ApiResponse.error(res, 'Failed to fetch users list.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id
   * Get complete master profile of a user (including all section data)
   */
  /**
 * GET /api/v1/admin/users/export
 * GET /api/v1/admin/users/export-csv
 * Export all users to CSV or JSON format with optional search, role, status filters
 */
  static async exportUsers(req, res) {
    try {
      const { search, role, is_blocked, status, format = 'csv' } = req.query;

      // Exclude admin staff/superadmins from user exports
      let whereClauses = [
        '(LOWER(COALESCE(role, "")) NOT IN ("admin", "superadmin", "super_admin"))'
      ];
      let queryParams = [];

      if (search) {
        whereClauses.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');
        queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }

      if (role && role.toLowerCase() !== 'all') {
        const lowerRole = role.toLowerCase();
        if (lowerRole === 'listener' || lowerRole === 'user') {
          whereClauses.push('(LOWER(COALESCE(role, "")) IN ("listener", "user", "") OR role IS NULL OR LOWER(COALESCE(subscription_type, "")) = "listener")');
        } else if (lowerRole === 'creator' || lowerRole === 'writer') {
          whereClauses.push('(LOWER(COALESCE(role, "")) IN ("creator", "writer") OR LOWER(COALESCE(subscription_type, "")) IN ("creator", "writer"))');
        } else {
          whereClauses.push('(LOWER(COALESCE(role, "")) = ? OR LOWER(COALESCE(subscription_type, "")) = ?)');
          queryParams.push(lowerRole, lowerRole);
        }
      }

      if (is_blocked !== undefined && is_blocked !== '') {
        const blockVal = is_blocked === '1' || is_blocked === 'true' || is_blocked === 1;
        whereClauses.push('is_blocked = ?');
        queryParams.push(blockVal ? 1 : 0);
      } else if (status) {
        if (status.toLowerCase() === 'banned' || status.toLowerCase() === 'suspended') {
          whereClauses.push('is_blocked = 1');
        } else if (status.toLowerCase() === 'active') {
          whereClauses.push('is_blocked = 0');
        }
      }

      const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

      const [users] = await pool.query(
        `SELECT id, name, email, phone, country, state, city, subscription_type, wallet_balance,
                CASE
                  WHEN LOWER(COALESCE(role, "")) = "admin" THEN "Admin"
                  WHEN LOWER(COALESCE(role, "")) = "creator" THEN "Creator"
                  ELSE "Listener"
                END as role,
                locale, is_blocked, created_at
         FROM users
         ${whereSql}
         ORDER BY id DESC`,
        queryParams
      );

      const todayStr = new Date().toISOString().split('T')[0];

      if (format.toLowerCase() === 'json') {
        return ApiResponse.success(res, {
          total: users.length,
          users,
        }, 'Users exported successfully.');
      }

      // Generate CSV
      const headers = ['User ID', 'Name', 'Email', 'Phone', 'Plan', 'Coins', 'Status', 'Role', 'Joined Date'];
      const csvRows = [headers.join(',')];

      users.forEach(u => {
        const joinedDate = u.created_at ? new Date(u.created_at).toISOString().split('T')[0] : '';
        const userStatus = u.is_blocked ? 'Banned' : 'Active';
        const plan = u.subscription_type || 'Free';
        const coins = Number(u.wallet_balance || 0).toFixed(2);
        const escapeCsv = (str) => `"${String(str || '').replace(/"/g, '""')}"`;

        csvRows.push([
          u.id,
          escapeCsv(u.name || 'User ' + u.id),
          escapeCsv(u.email || ''),
          escapeCsv(u.phone || ''),
          escapeCsv(plan),
          coins,
          escapeCsv(userStatus),
          escapeCsv(u.role || 'Listener'),
          escapeCsv(joinedDate),
        ].join(','));
      });

      const csvData = csvRows.join('\r\n');
      const filename = `rozfm_users_${todayStr}.csv`;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(csvData);
    } catch (error) {
      console.error('Admin Export Users Error:', error);
      return ApiResponse.error(res, 'Failed to export users.', 500);
    }
  }

  static async show(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query(
        `SELECT id, name, email, phone, country, state, city, age_group, gender, avatar_path,
                instagram_link, youtube_link, facebook_link,
                subscription_type, wallet_balance, wallet_balance as coins, platform, device_type,
                role, locale, is_blocked, blocked_at, last_login_at, created_at, updated_at
         FROM users WHERE id = ? LIMIT 1`,
        [userId]
      );

      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const user = userRows[0];

      // 1. Overview data
      const [[{ total_seconds }]] = await pool.query(
        'SELECT COALESCE(SUM(progress_seconds), 0) as total_seconds FROM watch_histories WHERE user_id = ?',
        [userId]
      );

      const [[{ completed_stories }]] = await pool.query(
        'SELECT COUNT(DISTINCT story_id) as completed_stories FROM watch_histories WHERE user_id = ? AND completed = 1',
        [userId]
      );

      const [[{ lifetime_spend }]] = await pool.query(
        "SELECT COALESCE(SUM(coins), 0) as lifetime_spend FROM coin_transactions WHERE user_id = ? AND type = 'debit'",
        [userId]
      );

      const overview = {
        coin_balance: Number(user.wallet_balance || 0),
        total_listening_hours: (Number(total_seconds || 0) / 3600).toFixed(1) + ' hrs',
        stories_completed: Number(completed_stories || 0),
        lifetime_spend: `₹${Number(lifetime_spend || 0).toLocaleString()}`,
        email: user.email || 'Not provided',
        phone: user.phone || 'Not provided',
        locale: user.locale || 'en-US',
        role: user.role || 'Listener',
      };

      // 2. Wallet & Coins transactions
      const [transactions] = await pool.query(
        'SELECT id, type, coins as amount, description, "Completed" as status, created_at as date FROM coin_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
        [userId]
      );

      // 3. Listening History
      const listeningHistory = await fetchUserListeningHistory(userId, 20);

      // 4. Premium Status
      const [subscriptions] = await pool.query(
        `SELECT s.id, s.status, s.starts_at, s.expires_at, p.name as plan_name
         FROM subscriptions s
         LEFT JOIN purchase_plans p ON s.plan_id = p.id
         WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 1`,
        [userId]
      );

      const premiumStatus = subscriptions.length > 0 ? {
        plan: subscriptions[0].plan_name || user.subscription_type || 'Free',
        status: subscriptions[0].status || 'Active',
        renews_on: subscriptions[0].expires_at ? new Date(subscriptions[0].expires_at).toLocaleDateString() : 'N/A',
        days_remaining: subscriptions[0].expires_at ? Math.max(0, Math.ceil((new Date(subscriptions[0].expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0,
      } : {
        plan: user.subscription_type || 'Free',
        status: 'Active',
        renews_on: 'N/A',
        days_remaining: 0,
      };

      // 5. Devices & Logins
      const devices = [
        {
          device: user.device_type === 'ios' ? 'iPhone 15 Pro' : 'Android Device',
          os: user.platform || 'Android 15',
          location: user.city && user.country ? `${user.city}, ${user.country}` : 'India',
          time: user.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'Recently active',
        }
      ];

      // 6. Moderation / Reports
      const reports = [];

      return ApiResponse.success(res, {
        user,
        overview,
        wallet_and_coins: transactions,
        recent_transactions: transactions,
        listening_history: listeningHistory,
        premium_status: premiumStatus,
        subscription: subscriptions[0] || null,
        devices_and_logins: devices,
        reports,
      });
    } catch (error) {
      console.error('Admin Get User Details Error:', error);
      return ApiResponse.error(res, 'Failed to fetch user details.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/overview
   * Section API 1: Overview Tab metrics & extended profile
   */
  static async getOverview(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }
      const user = userRows[0];

      const [[{ total_seconds }]] = await pool.query(
        'SELECT COALESCE(SUM(progress_seconds), 0) as total_seconds FROM watch_histories WHERE user_id = ?',
        [userId]
      );

      const [[{ completed_stories }]] = await pool.query(
        'SELECT COUNT(DISTINCT story_id) as completed_stories FROM watch_histories WHERE user_id = ? AND completed = 1',
        [userId]
      );

      const [[{ lifetime_spend }]] = await pool.query(
        "SELECT COALESCE(SUM(coins), 0) as lifetime_spend FROM coin_transactions WHERE user_id = ? AND type = 'debit'",
        [userId]
      );

      return ApiResponse.success(res, {
        user_id: Number(userId),
        coin_balance: Number(user.wallet_balance || 0),
        total_listening_hours: (Number(total_seconds || 0) / 3600).toFixed(1) + ' hrs',
        stories_completed: Number(completed_stories || 0),
        lifetime_spend: `₹${Number(lifetime_spend || 0).toLocaleString()}`,
        profile: {
          name: user.name,
          email: user.email,
          phone: user.phone || 'Not provided',
          locale: user.locale || 'en-US',
          role: user.role || 'Listener',
          subscription_type: user.subscription_type || 'Free',
          status: user.is_blocked ? 'Banned' : 'Active',
          joined: user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A',
        }
      });
    } catch (error) {
      console.error('User Overview Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch user overview.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/wallet-transactions
   * Section API 2: Wallet & Coins Tab transactions list
   */
  static async getWalletTransactions(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT wallet_balance FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const [transactions] = await pool.query(
        `SELECT 
           id,
           COALESCE(reference_id, CONCAT('TXN-', id)) as transaction_id,
           type,
           COALESCE(NULLIF(coins, 0), amount, 0) as amount,
           coins,
           amount as cash_amount,
           description,
           COALESCE(payment_status, 'Success') as status,
           created_at as date,
           created_at
         FROM coin_transactions 
         WHERE user_id = ? 
         ORDER BY id DESC`,
        [userId]
      );

      return ApiResponse.success(res, transactions);
    } catch (error) {
      console.error('User Wallet Transactions Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch wallet transactions.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/listening-history
   * Section API 3: Listening History Tab
   */
  static async getListeningHistory(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
      if (hasPagination) {
        const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
        const offset = (pageNum - 1) * limitNum;

        const [[{ total }]] = await pool.query(
          'SELECT COUNT(*) as total FROM watch_histories WHERE user_id = ?',
          [userId]
        );
        const totalItems = Number(total || 0);
        const history = await fetchUserListeningHistory(userId, { limit: limitNum, offset });

        return ApiResponse.success(res, {
          history,
          pagination: {
            total: totalItems,
            page: pageNum,
            limit: limitNum,
            total_pages: Math.max(1, Math.ceil(totalItems / limitNum)),
          },
        });
      }

      const history = await fetchUserListeningHistory(userId);

      return ApiResponse.success(res, history);
    } catch (error) {
      console.error('User Listening History Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch listening history.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/unlock-episode-history
   * Section API: Daily Ad-Unlock Episode History Tab
   */
  static async getUnlockEpisodeHistory(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const { page = 1, limit = 10, date = null } = req.query;
      const result = await AdUnlockHistoryService.getAdminUserHistory(userId, { page, limit, date });

      return ApiResponse.success(res, result);
    } catch (error) {
      console.error('User Unlock Episode History Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch unlock episode history.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/premium-status
   * Section API 4: Premium Status Tab
   */
  static async getPremiumStatus(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT subscription_type FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const [subscriptions] = await pool.query(
        `SELECT s.id, s.status, s.starts_at, s.expires_at, s.is_manual, s.assigned_by, s.notes, p.name as plan_name, p.id as plan_id
         FROM subscriptions s
         LEFT JOIN purchase_plans p ON s.plan_id = p.id
         WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 1`,
        [userId]
      );

      const isManual = subscriptions.length > 0 && Boolean(subscriptions[0].is_manual || subscriptions[0].assigned_by === 'admin');

      const premiumStatus = subscriptions.length > 0 ? {
        plan: subscriptions[0].plan_name || userRows[0].subscription_type || 'Free',
        plan_name: subscriptions[0].plan_name || userRows[0].subscription_type || 'Free',
        subscription_type: subscriptions[0].plan_name || userRows[0].subscription_type || 'Free',
        plan_id: subscriptions[0].plan_id || null,
        status: subscriptions[0].status || 'Active',
        is_manual: isManual,
        assigned_by: subscriptions[0].assigned_by || (isManual ? 'admin' : 'user'),
        source: isManual ? 'Admin Manual' : 'App Purchase',
        notes: subscriptions[0].notes || null,
        renews_on: subscriptions[0].expires_at ? new Date(subscriptions[0].expires_at).toLocaleDateString() : 'N/A',
        days_remaining: subscriptions[0].expires_at ? Math.max(0, Math.ceil((new Date(subscriptions[0].expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0,
        total_days: 30,
        progress_percent: subscriptions[0].expires_at ? Math.min(100, Math.round((Math.max(0, Math.ceil((new Date(subscriptions[0].expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) / 30) * 100)) : 0,
      } : {
        plan: userRows[0].subscription_type || 'Free',
        plan_name: userRows[0].subscription_type || 'Free',
        subscription_type: userRows[0].subscription_type || 'Free',
        plan_id: null,
        status: 'Active',
        is_manual: false,
        assigned_by: 'user',
        source: 'None',
        notes: null,
        renews_on: 'N/A',
        days_remaining: 0,
        total_days: 30,
        progress_percent: 0,
      };

      return ApiResponse.success(res, premiumStatus);
    } catch (error) {
      console.error('User Premium Status Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch premium status.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/devices
   * Section API 5: Devices & Logins Tab
   */
  static async getDevices(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query(
        'SELECT id, platform, device_type, city, country, last_login_at FROM users WHERE id = ? LIMIT 1',
        [userId]
      );

      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const user = userRows[0];
      const devices = user.device_type || user.platform || user.last_login_at ? [
        {
          device: user.device_type === 'ios' ? 'iPhone 15 Pro' : (user.device_type ? `${user.device_type} Device` : 'Mobile Device'),
          os: user.platform || 'Android',
          location: user.city && user.country ? `${user.city}, ${user.country}` : (user.country || 'India'),
          time: user.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'Recently active',
        }
      ] : [];

      return ApiResponse.success(res, devices);
    } catch (error) {
      console.error('User Devices Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch device login history.', 500);
    }
  }

  /**
   * GET /api/v1/admin/users/:id/reports
   * Section API 6: Moderation Reports Tab
   */
  static async getReports(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      return ApiResponse.success(res, []);
    } catch (error) {
      console.error('User Reports Section Error:', error);
      return ApiResponse.error(res, 'Failed to fetch user moderation reports.', 500);
    }
  }

  /**
   * POST /api/v1/admin/users
   * Create a new user
   */
  static async store(req, res) {
    try {
      const { name, email, phone, password, subscription_type, locale, role, status, is_blocked } = req.body;

      if (!name) {
        return ApiResponse.error(res, 'User name is required.', 422);
      }
      if (!email && !phone) {
        return ApiResponse.error(res, 'Either email or phone number is required.', 422);
      }
      if (!password) {
        return ApiResponse.error(res, 'Password is required when creating a user.', 422);
      }

      const normalizedEmail = email ? email.trim().toLowerCase() : null;
      const normalizedPhone = phone ? phone.trim() : null;

      if (normalizedEmail) {
        const [existingEmail] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
        if (existingEmail.length > 0) {
          return ApiResponse.error(res, 'Email is already registered.', 422);
        }
      }

      if (normalizedPhone) {
        const [existingPhone] = await pool.query('SELECT id FROM users WHERE phone = ? LIMIT 1', [normalizedPhone]);
        if (existingPhone.length > 0) {
          return ApiResponse.error(res, 'Phone number is already registered.', 422);
        }
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const userRole = role || 'Listener';
      const subType = subscription_type || 'Free';
      const userLocale = locale || 'en-US';

      let blockVal = 0;
      if (is_blocked !== undefined) {
        blockVal = is_blocked === 1 || is_blocked === '1' || is_blocked === true ? 1 : 0;
      } else if (status) {
        blockVal = status === 'Banned' || status === 'Suspended' ? 1 : 0;
      }

      const [result] = await pool.query(
        `INSERT INTO users (name, email, phone, password, subscription_type, locale, role, is_blocked, blocked_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [
          name.trim(),
          normalizedEmail,
          normalizedPhone,
          hashedPassword,
          subType,
          userLocale,
          userRole,
          blockVal,
          blockVal ? new Date() : null,
        ]
      );

      const newUserId = result.insertId;

      const [createdRows] = await pool.query(
        `SELECT id, name, email, phone, subscription_type, wallet_balance, wallet_balance as coins,
                role, locale, is_blocked, created_at, updated_at
         FROM users WHERE id = ? LIMIT 1`,
        [newUserId]
      );

      return ApiResponse.success(
        res,
        { user: createdRows[0] },
        'User created successfully.',
        201
      );
    } catch (error) {
      console.error('Admin Create User Error:', error);
      return ApiResponse.error(res, 'Failed to create new user.', 500);
    }
  }

  /**
   * PUT /api/v1/admin/users/:id
   * POST /api/v1/admin/users/:id
   * Update user profile, role, or block status
   */
  static async update(req, res) {
    try {
      const userId = req.params.id;
      const { name, email, phone, password, subscription_type, locale, role, status, is_blocked } = req.body;

      const [userRows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const updateFields = [];
      const queryParams = [];

      if (name !== undefined) {
        updateFields.push('`name` = ?');
        queryParams.push(name.trim());
      }
      if (email !== undefined) {
        const normalizedEmail = email ? email.trim().toLowerCase() : null;
        if (normalizedEmail) {
          const [dupEmail] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1', [normalizedEmail, userId]);
          if (dupEmail.length > 0) {
            return ApiResponse.error(res, 'Email is already used by another account.', 422);
          }
        }
        updateFields.push('`email` = ?');
        queryParams.push(normalizedEmail);
      }
      if (phone !== undefined) {
        const normalizedPhone = phone ? phone.trim() : null;
        if (normalizedPhone) {
          const [dupPhone] = await pool.query('SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1', [normalizedPhone, userId]);
          if (dupPhone.length > 0) {
            return ApiResponse.error(res, 'Phone is already used by another account.', 422);
          }
        }
        updateFields.push('`phone` = ?');
        queryParams.push(normalizedPhone);
      }
      if (password && password.trim() !== '') {
        const hashedPassword = await bcrypt.hash(password, 10);
        updateFields.push('`password` = ?');
        queryParams.push(hashedPassword);
      }
      if (req.body.plan_id || req.body.subscription_plan_id) {
        const planId = req.body.plan_id || req.body.subscription_plan_id;
        try {
          await SubscriptionService.assignPlan({
            userId,
            planId,
            durationDays: req.body.duration_days || req.body.durationDays,
            assignedBy: 'admin',
            isManual: true,
            notes: req.body.subscription_notes || req.body.notes || 'Manually assigned by Admin',
          });
        } catch (planErr) {
          console.warn('Subscription assignment warning on user update:', planErr.message);
        }
      } else if (subscription_type !== undefined) {
        updateFields.push('`subscription_type` = ?');
        queryParams.push(subscription_type);
      }
      if (locale !== undefined) {
        updateFields.push('`locale` = ?');
        queryParams.push(locale);
      }
      if (role !== undefined) {
        updateFields.push('`role` = ?');
        queryParams.push(role);
      }

      let blockVal = undefined;
      if (is_blocked !== undefined) {
        blockVal = is_blocked === 1 || is_blocked === '1' || is_blocked === true;
      } else if (status !== undefined) {
        blockVal = status === 'Banned' || status === 'Suspended';
      }

      if (blockVal !== undefined) {
        updateFields.push('`is_blocked` = ?');
        queryParams.push(blockVal ? 1 : 0);
        if (blockVal) {
          updateFields.push('`blocked_at` = NOW()');
        } else {
          updateFields.push('`blocked_at` = NULL');
        }
      }

      if (updateFields.length > 0) {
        queryParams.push(userId);
        await pool.query(
          `UPDATE users SET ${updateFields.join(', ')}, updated_at = NOW() WHERE id = ?`,
          queryParams
        );
      }

      const [updated] = await pool.query(
        `SELECT id, name, email, phone, subscription_type, wallet_balance, wallet_balance as coins,
                role, locale, is_blocked, created_at, updated_at
         FROM users WHERE id = ? LIMIT 1`,
        [userId]
      );

      return ApiResponse.success(res, { user: updated[0] }, 'User details updated successfully.');
    } catch (error) {
      console.error('Admin Update User Error:', error);
      return ApiResponse.error(res, 'Failed to update user details.', 500);
    }
  }

  /**
   * DELETE /api/v1/admin/users/:id
   * Permanently delete a user account
   */
  static async destroy(req, res) {
    try {
      const userId = req.params.id;

      const [userRows] = await pool.query('SELECT id, name FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      await pool.query('DELETE FROM users WHERE id = ?', [userId]);

      return ApiResponse.success(res, { success: true }, `User #${userId} deleted successfully.`);
    } catch (error) {
      console.error('Admin Delete User Error:', error);
      return ApiResponse.error(res, 'Failed to delete user account.', 500);
    }
  }

  /**
   * POST /api/v1/admin/users/:id/wallet
   * Credit or debit user wallet balance
   */
  static async updateWallet(req, res) {
    try {
      const userId = req.params.id;
      const { coins, amount, type = 'credit', action, description, reason } = req.body;

      const coinAmount = parseInt(coins !== undefined ? coins : amount, 10);
      if (isNaN(coinAmount) || coinAmount <= 0) {
        return ApiResponse.error(res, 'Valid coin amount is required.', 422);
      }

      const [userRows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
      if (userRows.length === 0) {
        return ApiResponse.error(res, 'User not found.', 404);
      }

      const walletAction = action || type;
      const currentBalance = Number(userRows[0].wallet_balance || 0);
      let newBalance = currentBalance;

      if (walletAction === 'credit') {
        newBalance += coinAmount;
      } else {
        newBalance = Math.max(0, currentBalance - coinAmount);
      }

      await pool.query('UPDATE users SET wallet_balance = ?, updated_at = NOW() WHERE id = ?', [newBalance, userId]);

      const note = description || reason || (walletAction === 'credit' ? 'Admin credited wallet' : 'Admin debited wallet');

      // Record transaction log
      await pool.query(
        'INSERT INTO coin_transactions (user_id, type, coins, description) VALUES (?, ?, ?, ?)',
        [userId, walletAction === 'credit' ? 'credit' : 'debit', coinAmount, note]
      );

      return ApiResponse.success(
        res,
        { user_id: Number(userId), new_balance: newBalance, coins: newBalance },
        `User wallet ${walletAction === 'credit' ? 'credited' : 'debited'} successfully.`
      );
    } catch (error) {
      console.error('Admin Wallet Update Error:', error);
      return ApiResponse.error(res, 'Failed to update user wallet balance.', 500);
    }
  }

  /**
   * POST /api/v1/admin/users/:id/subscription
   * POST /api/v1/admin/users/:id/assign-plan
   * Assign subscription plan to user manually by admin
   */
  static async assignSubscription(req, res) {
    try {
      const userId = req.params.id || req.body.user_id;
      const { plan_id, planId, duration_days, durationDays, notes } = req.body;
      const targetPlanId = plan_id || planId;

      if (!targetPlanId) {
        return ApiResponse.error(res, 'plan_id is required.', 422);
      }

      const result = await SubscriptionService.assignPlan({
        userId,
        planId: targetPlanId,
        durationDays: duration_days || durationDays,
        assignedBy: 'admin',
        isManual: true,
        notes: notes || 'Manually assigned by Admin',
      });

      return ApiResponse.success(
        res,
        result,
        `Subscription plan "${result.plan_name}" successfully assigned to ${result.user_name || 'user'}.`
      );
    } catch (error) {
      console.error('Admin Assign Subscription Error:', error);
      return ApiResponse.error(res, error.message || 'Failed to assign subscription.', 500);
    }
  }
}

module.exports = UserController;

const { pool } = require('../config/db');

class AdUnlockHistoryService {
  /**
   * Read daily ad unlock limit from settings table (0 = unlimited).
   */
  static async getDailyLimit() {
    const [[row]] = await pool.query(
      "SELECT `value` FROM settings WHERE `key` = 'ad_unlock_episode_limit' LIMIT 1"
    );
    return Math.max(0, parseInt(row?.value, 10) || 0);
  }

  static _formatRow(r) {
    const unlockType = r.unlock_type || 'ad';
    return {
      id: Number(r.id),
      user_id: Number(r.user_id),
      date: r.date,
      episode_id: Number(r.episode_id),
      coins_spent: Number(r.coins_spent || 0),
      unlock_type: unlockType,
      unlocked_by: unlockType,
      unlocked_at: r.unlocked_at,
      created_at: r.unlocked_at,
      episode_title: r.episode_title || (r.episode_number ? `Episode ${r.episode_number}` : `Episode #${r.episode_id}`),
      episode_number: r.episode_number ? Number(r.episode_number) : null,
      story_id: r.story_id ? Number(r.story_id) : null,
      story_title: r.story_title || 'Untitled Story',
      genre: r.genre || 'Story',
    };
  }

  /**
   * Get a user's daily ad-unlock summary & episode list from user_episode_unlocks (defaults to today).
   */
  static async getUserDailySummary(userId, targetDate = null) {
    const [episodeLimit, [[{ today }]]] = await Promise.all([
      AdUnlockHistoryService.getDailyLimit(),
      pool.query("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today"),
    ]);

    const date = targetDate || today;
    const dateFilterSql = targetDate ? 'DATE(ueu.unlocked_at) = ?' : 'DATE(ueu.unlocked_at) = CURDATE()';
    const params = targetDate ? [userId, targetDate] : [userId];

    const [rows] = await pool.query(
      `SELECT ueu.id, ueu.user_id, DATE_FORMAT(ueu.unlocked_at, '%Y-%m-%d') AS date,
              ueu.episode_id, ueu.coins_spent, ueu.unlock_type, ueu.unlocked_at,
              e.title AS episode_title,
              COALESCE(e.episode_number, e.position) AS episode_number,
              s.id AS story_id,
              s.title AS story_title,
              c.category_name AS genre
       FROM user_episode_unlocks ueu
       LEFT JOIN episodes e ON ueu.episode_id = e.id
       LEFT JOIN stories s ON e.story_id = s.id
       LEFT JOIN categories c ON s.category_id = c.id
       WHERE ueu.user_id = ? AND ueu.unlock_type = 'ad' AND ${dateFilterSql}
       ORDER BY ueu.id DESC`,
      params
    );

    const unlockedByAd = rows.length;
    const maxLimitReached = episodeLimit > 0 ? unlockedByAd >= episodeLimit : false;
    const remainingUnlocks = episodeLimit > 0 ? Math.max(0, episodeLimit - unlockedByAd) : null;

    return {
      user_id: Number(userId),
      date,
      episode_limit: episodeLimit,
      unlocked_by_ad: unlockedByAd,
      remaining_unlocks: remainingUnlocks,
      max_limit_reached: maxLimitReached,
      episodes: rows.map(AdUnlockHistoryService._formatRow),
    };
  }

  /**
   * Fetch paginated ad-unlock history from user_episode_unlocks across all dates for Admin Panel.
   */
  static async getAdminUserHistory(userId, { page = 1, limit = 10, date = null } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const whereSql = date
      ? "WHERE ueu.user_id = ? AND ueu.unlock_type = 'ad' AND DATE(ueu.unlocked_at) = ?"
      : "WHERE ueu.user_id = ? AND ueu.unlock_type = 'ad'";
    const whereParams = date ? [userId, date] : [userId];

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM user_episode_unlocks ueu ${whereSql}`,
      whereParams
    );

    const [rows] = await pool.query(
      `SELECT ueu.id, ueu.user_id, DATE_FORMAT(ueu.unlocked_at, '%Y-%m-%d') AS date,
              ueu.episode_id, ueu.coins_spent, ueu.unlock_type, ueu.unlocked_at,
              e.title AS episode_title,
              COALESCE(e.episode_number, e.position) AS episode_number,
              s.id AS story_id,
              s.title AS story_title,
              c.category_name AS genre
       FROM user_episode_unlocks ueu
       LEFT JOIN episodes e ON ueu.episode_id = e.id
       LEFT JOIN stories s ON e.story_id = s.id
       LEFT JOIN categories c ON s.category_id = c.id
       ${whereSql}
       ORDER BY ueu.unlocked_at DESC, ueu.id DESC
       LIMIT ? OFFSET ?`,
      [...whereParams, limitNum, offset]
    );

    const todaySummary = await AdUnlockHistoryService.getUserDailySummary(userId);

    return {
      history: rows.map(AdUnlockHistoryService._formatRow),
      summary: {
        date: todaySummary.date,
        episode_limit: todaySummary.episode_limit,
        unlocked_by_ad: todaySummary.unlocked_by_ad,
        remaining_unlocks: todaySummary.remaining_unlocks,
        max_limit_reached: todaySummary.max_limit_reached,
      },
      pagination: {
        total: Number(total || 0),
        page: pageNum,
        limit: limitNum,
        total_pages: Math.max(1, Math.ceil(Number(total || 0) / limitNum)),
      },
    };
  }
}

module.exports = AdUnlockHistoryService;

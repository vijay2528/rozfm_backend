const { pool } = require('../config/db');
const ApiResponse = require('../utils/apiResponse');
const { toEpisodeFieldsArray } = require('../utils/storyPresenter');
const PushNotificationService = require('../services/pushNotificationService');
const PushNotificationSettings = require('../services/pushNotificationSettings');
const AdUnlockHistoryService = require('../services/adUnlockHistoryService');

class EpisodeController {
  /**
   * GET /api/v1/episodes or GET /api/v1/stories/:storyId/episodes
   * Fetch paginated list of episodes with total count, progress for every episode, and last resume episode
   */
  static async index(req, res) {
    try {
      const storyId = req.params.storyId || req.params.id || req.query.story_id;
      const { search, page = 1, limit = 10, filter, status, is_locked, is_unlocked, is_scheduled, is_downloadable, publish_as } = req.query;
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.min(1000, Math.max(1, parseInt(limit, 10) || 10));
      const offset = (pageNum - 1) * limitNum;
      const userId = req.user ? req.user.id : null;

      let whereClauses = ['1=1'];
      let queryParams = [];

      if (storyId) {
        whereClauses.push('e.story_id = ?');
        queryParams.push(storyId);
      }

      if (search) {
        whereClauses.push('(e.title LIKE ? OR e.description LIKE ?)');
        queryParams.push(`%${search}%`, `%${search}%`);
      }

      // Collect active filter flags
      let activeFilters = new Set();
      const rawFilter = filter || status;
      if (rawFilter) {
        const filterItems = Array.isArray(rawFilter) ? rawFilter : String(rawFilter).split(',');
        filterItems.forEach((item) => {
          const trimmed = String(item).trim().toLowerCase();
          if (['locked', 'unlocked', 'scheduled', 'downloadable', 'publish_now', 'schedule_for_later', 'schedule'].includes(trimmed)) {
            activeFilters.add(trimmed);
          }
        });
      }
      if (is_locked === 'true' || is_locked === '1' || is_locked === 1 || is_locked === true) activeFilters.add('locked');
      if (is_unlocked === 'true' || is_unlocked === '1' || is_unlocked === 1 || is_unlocked === true) activeFilters.add('unlocked');
      if (is_scheduled === 'true' || is_scheduled === '1' || is_scheduled === 1 || is_scheduled === true) activeFilters.add('scheduled');
      if (is_downloadable === 'true' || is_downloadable === '1' || is_downloadable === 1 || is_downloadable === true) activeFilters.add('downloadable');

      if (activeFilters.has('locked')) {
        if (userId) {
          whereClauses.push('(e.is_premium = 1 AND e.id NOT IN (SELECT episode_id FROM user_episode_unlocks WHERE user_id = ?))');
          queryParams.push(userId);
        } else {
          whereClauses.push('e.is_premium = 1');
        }
      }

      if (activeFilters.has('unlocked')) {
        if (userId) {
          whereClauses.push('(e.is_premium = 0 OR e.id IN (SELECT episode_id FROM user_episode_unlocks WHERE user_id = ?))');
          queryParams.push(userId);
        } else {
          whereClauses.push('e.is_premium = 0');
        }
      }

      // Publish_as filter resolution
      let publishAsVal = publish_as;
      if (!publishAsVal) {
        if (activeFilters.has('publish_now') && (activeFilters.has('schedule_for_later') || activeFilters.has('schedule') || activeFilters.has('scheduled'))) {
          publishAsVal = 'publish_now,schedule_for_later';
        } else if (activeFilters.has('publish_now')) {
          publishAsVal = 'publish_now';
        } else if (activeFilters.has('schedule_for_later') || activeFilters.has('schedule') || activeFilters.has('scheduled')) {
          publishAsVal = 'schedule_for_later';
        }
      }

      if (publishAsVal !== undefined && publishAsVal !== null && String(publishAsVal).trim() !== '') {
        const publishAsItems = (Array.isArray(publishAsVal) ? publishAsVal : String(publishAsVal).split(','))
          .map((item) => String(item).trim().toLowerCase())
          .filter((item) => item !== '' && item !== 'all');

        if (publishAsItems.length > 0) {
          const conditions = [];
          publishAsItems.forEach((item) => {
            if (item === 'publish_now' || item === 'published' || item === 'now') {
              conditions.push("((LOWER(COALESCE(e.publish_as, 'publish_now')) = 'publish_now' OR e.publish_as IS NULL OR e.publish_as = '') AND (e.scheduled_at IS NULL OR e.scheduled_at = '' OR e.scheduled_at = '0000-00-00 00:00:00') AND LOWER(COALESCE(e.publish_as, '')) NOT LIKE '%schedule%')");
            } else if (item === 'schedule_for_later' || item === 'scheduled' || item === 'schedule' || item.includes('schedule')) {
              conditions.push("(LOWER(COALESCE(e.publish_as, '')) LIKE '%schedule%' OR (e.scheduled_at IS NOT NULL AND e.scheduled_at != '' AND e.scheduled_at != '0000-00-00 00:00:00'))");
            } else {
              conditions.push('LOWER(e.publish_as) = ?');
              queryParams.push(item);
            }
          });

          if (conditions.length > 0) {
            whereClauses.push(`(${conditions.join(' OR ')})`);
          }
        }
      }

      if (activeFilters.has('scheduled') && (!publishAsVal || !String(publishAsVal).toLowerCase().includes('schedule'))) {
        whereClauses.push("(LOWER(COALESCE(e.publish_as, '')) LIKE '%schedule%' OR (e.scheduled_at IS NOT NULL AND e.scheduled_at != '' AND e.scheduled_at != '0000-00-00 00:00:00'))");
      }

      if (activeFilters.has('downloadable')) {
        whereClauses.push("(e.audio_path IS NOT NULL AND e.audio_path != '' AND (e.is_downloadable IS NULL OR e.is_downloadable = 1))");
      }

      const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

      const [[{ count }]] = await pool.query(`SELECT COUNT(*) as count FROM episodes e ${whereSql}`, queryParams);

      const [episodes] = await pool.query(
        `SELECT e.*, s.title as story_title, s.cover_image_path as story_cover_image_path
         FROM episodes e
         LEFT JOIN stories s ON e.story_id = s.id
         ${whereSql}
         ORDER BY e.position ASC, e.id ASC
         LIMIT ? OFFSET ?`,
        [...queryParams, limitNum, offset]
      );

      let userUnlockedEpisodeIds = new Set();
      let hasActiveMembership = false;
      let watchHistoryMap = {};
      let lastWatchedEpisodeId = null;

      if (userId && episodes.length > 0) {
        const [subRows] = await pool.query(
          "SELECT id FROM subscriptions WHERE user_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1",
          [userId]
        );
        const [userRows] = await pool.query(
          "SELECT subscription_type, role FROM users WHERE id = ? LIMIT 1",
          [userId]
        );
        if (subRows.length > 0 || (userRows.length > 0 && (userRows[0].subscription_type === 'vip' || userRows[0].role === 'vip'))) {
          hasActiveMembership = true;
        }

        const [unlocks] = await pool.query(
          'SELECT episode_id FROM user_episode_unlocks WHERE user_id = ?',
          [userId]
        );
        unlocks.forEach((u) => {
          if (u.episode_id !== null && u.episode_id !== undefined) {
            userUnlockedEpisodeIds.add(Number(u.episode_id));
            userUnlockedEpisodeIds.add(String(u.episode_id));
          }
        });

        const [coinUnlocks] = await pool.query(
          "SELECT reference_id FROM coin_transactions WHERE user_id = ? AND (type = 'spend' OR type = 'debit') AND reference_id IS NOT NULL AND reference_id != ''",
          [userId]
        );
        coinUnlocks.forEach((c) => {
          if (c.reference_id !== null && c.reference_id !== undefined && c.reference_id !== '') {
            userUnlockedEpisodeIds.add(Number(c.reference_id));
            userUnlockedEpisodeIds.add(String(c.reference_id));
          }
        });

        const episodeIds = episodes.map((ep) => ep.id);

        // Query watch history for user
        let whQuery = 'SELECT * FROM watch_histories WHERE user_id = ? AND episode_id IN (?) ORDER BY GREATEST(COALESCE(last_watched_at, \'1970-01-01\'), COALESCE(updated_at, \'1970-01-01\'), COALESCE(created_at, \'1970-01-01\')) DESC, id DESC';
        let whParams = [userId, episodeIds];

        if (storyId) {
          whQuery = 'SELECT * FROM watch_histories WHERE user_id = ? AND story_id = ? AND episode_id IS NOT NULL ORDER BY GREATEST(COALESCE(last_watched_at, \'1970-01-01\'), COALESCE(updated_at, \'1970-01-01\'), COALESCE(created_at, \'1970-01-01\')) DESC, id DESC';
          whParams = [userId, storyId];
        }

        const [whRows] = await pool.query(whQuery, whParams);
        whRows.forEach((wh) => {
          if (wh.episode_id && !watchHistoryMap[wh.episode_id]) {
            watchHistoryMap[wh.episode_id] = wh;
          }
        });

        // Determine last watched/resumed episode across story
        if (whRows.length > 0) {
          const validHistory = whRows.filter((r) => r.episode_id);
          if (validHistory.length > 0) {
            lastWatchedEpisodeId = Number(validHistory[0].episode_id);
          }
        }
      }

      // Calculate story-wise next episode numbers for all stories present in current result
      const storyIdsInList = [...new Set(episodes.map((e) => e.story_id).filter(Boolean))];
      let storyNextEpMap = {};

      if (storyIdsInList.length > 0) {
        const [maxRows] = await pool.query(
          `SELECT story_id, COALESCE(MAX(position), MAX(episode_number), COUNT(*), 0) AS max_ep
           FROM episodes
           WHERE story_id IN (?)
           GROUP BY story_id`,
          [storyIdsInList]
        );
        maxRows.forEach((r) => {
          storyNextEpMap[r.story_id] = (Number(r.max_ep) || 0) + 1;
        });
      }

      const result = episodes.map((ep) => {
        const isUnlocked = !ep.is_premium || hasActiveMembership || Boolean(userId && (userUnlockedEpisodeIds.has(Number(ep.id)) || userUnlockedEpisodeIds.has(String(ep.id))));
        const wh = watchHistoryMap[ep.id] || null;
        const isLastW = Boolean(lastWatchedEpisodeId && ep.id === lastWatchedEpisodeId);
        const progressData = wh ? { ...wh, is_last_watched: isLastW } : { is_last_watched: isLastW };
        const nextEpNum = storyNextEpMap[ep.story_id] || ((Number(ep.position || ep.episode_number || 0)) + 1);

        return toEpisodeFieldsArray(ep, ep.story_title, isUnlocked, progressData, nextEpNum);
      });

      // Construct last resume / last watched episode object for top-level response
      let lastWatchedEpisodeObj = null;
      if (userId && lastWatchedEpisodeId) {
        let targetEp = episodes.find((e) => e.id === lastWatchedEpisodeId);
        if (!targetEp) {
          const [fetched] = await pool.query(
            `SELECT e.*, s.title as story_title, s.cover_image_path as story_cover_image_path
             FROM episodes e JOIN stories s ON e.story_id = s.id WHERE e.id = ? LIMIT 1`,
            [lastWatchedEpisodeId]
          );
          if (fetched.length > 0) targetEp = fetched[0];
        }

        if (targetEp) {
          const wh = watchHistoryMap[targetEp.id] || null;
          const isUnlocked = !targetEp.is_premium || hasActiveMembership || Boolean(userId && (userUnlockedEpisodeIds.has(Number(targetEp.id)) || userUnlockedEpisodeIds.has(String(targetEp.id))));
          const progressData = wh ? { ...wh, is_last_watched: true } : { is_last_watched: true };
          const nextEpNum = storyNextEpMap[targetEp.story_id] || null;
          lastWatchedEpisodeObj = toEpisodeFieldsArray(targetEp, targetEp.story_title, isUnlocked, progressData, nextEpNum);
        }
      }

      return ApiResponse.success(res, {
        last_watched_episode: lastWatchedEpisodeObj,
        last_resume_episode: lastWatchedEpisodeObj,
        episodes: result,
        total: count,
        total_number: count,
        page: pageNum,
        limit: limitNum,
        total_pages: Math.ceil(count / limitNum),
        pagination: {
          total: count,
          page: pageNum,
          limit: limitNum,
          total_pages: Math.ceil(count / limitNum),
        },
      });
    } catch (error) {
      console.error('List Episodes Error:', error);
      return ApiResponse.error(res, 'Failed to fetch episodes list.', 500);
    }
  }

  /**
   * GET /api/v1/episodes/:id
   * Fetch single episode details
   */
  static async show(req, res) {
    try {
      const episodeId = req.params.id || req.params.episode;
      const userId = req.user ? req.user.id : null;

      const [rows] = await pool.query(
        `SELECT e.*, s.title as story_title, s.cover_image_path as story_cover_image_path
         FROM episodes e
         JOIN stories s ON e.story_id = s.id
         WHERE e.id = ? LIMIT 1`,
        [episodeId]
      );

      if (rows.length === 0) {
        return ApiResponse.error(res, 'Episode not found.', 444);
      }

      const episode = rows[0];

      let isUnlocked = true;
      if (episode.is_premium) {
        if (!userId) {
          isUnlocked = false;
        } else {
          const [subRows] = await pool.query(
            "SELECT id FROM subscriptions WHERE user_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1",
            [userId]
          );
          const [userRows] = await pool.query(
            "SELECT subscription_type, role FROM users WHERE id = ? LIMIT 1",
            [userId]
          );
          const hasActiveMembership = subRows.length > 0 || (userRows.length > 0 && (userRows[0].subscription_type === 'vip' || userRows[0].role === 'vip'));

          if (hasActiveMembership) {
            isUnlocked = true;
          } else {
            const [unlockRow] = await pool.query(
              'SELECT id FROM user_episode_unlocks WHERE user_id = ? AND episode_id = ? LIMIT 1',
              [userId, episodeId]
            );
            isUnlocked = unlockRow.length > 0;
          }
        }
      }

      let wh = null;
      if (userId) {
        const [whRows] = await pool.query(
          'SELECT * FROM watch_histories WHERE user_id = ? AND episode_id = ? LIMIT 1',
          [userId, episodeId]
        );
        if (whRows.length > 0) wh = whRows[0];
      }

      const result = toEpisodeFieldsArray(episode, episode.story_title, isUnlocked, wh);
      return ApiResponse.success(res, { episode: result });
    } catch (error) {
      console.error('Get Episode Error:', error);
      return ApiResponse.error(res, 'Failed to fetch episode.', 500);
    }
  }

  /**
   * POST /api/v1/episodes
   * Create a new episode for a story
   */
  static async store(req, res) {
    try {
      const {
        story_id,
        title,
        episode_number,
        episode_no,
        position,
        description,
        publish_as,
        scheduled_at,
        schedule_date_time,
        audio_title,
        coins,
        is_premium,
        is_downloadable,
        duration_seconds,
        duration_minutes,
        audio_file,
        audio_path,
      } = req.body || {};

      const targetStoryId = req.params.storyId || story_id;

      if (!targetStoryId || !title || String(title).trim() === '') {
        return ApiResponse.error(res, 'Story ID and episode title are required.', 422);
      }

      // Verify parent story exists
      const [storyRows] = await pool.query('SELECT title FROM stories WHERE id = ? LIMIT 1', [targetStoryId]);
      if (storyRows.length === 0) {
        return ApiResponse.error(res, 'Parent story not found.', 444);
      }

      let epPosition = episode_number || episode_no || position;
      epPosition = epPosition ? parseInt(epPosition, 10) : null;
      if (!epPosition) {
        const [[{ ep_count }]] = await pool.query('SELECT COUNT(*) as ep_count FROM episodes WHERE story_id = ?', [targetStoryId]);
        epPosition = (ep_count || 0) + 1;
      }

      // Default coins to 25 if not provided or empty
      const coinCost = coins !== undefined && coins !== null && coins !== ''
        ? parseInt(coins, 10)
        : 25;

      const publishAsMode = publish_as || 'publish_now';
      const scheduledDateTime = scheduled_at || schedule_date_time || null;
      let publishedAt = new Date();
      if (publishAsMode === 'schedule_for_later' && scheduledDateTime) {
        publishedAt = new Date(scheduledDateTime);
      }

      let audioFilePath = typeof audio_file === 'string' ? audio_file : (audio_path || null);
      const uploadedFile = req.file || (req.files && req.files.length > 0 ? (req.files.find(f => f.fieldname === 'audio_file' || f.fieldname === 'audio') || req.files[0]) : null);
      if (uploadedFile) {
        const { uploadToR2 } = require('../services/r2StorageService');
        audioFilePath = await uploadToR2(uploadedFile, 'episodes');
      }

      const createdById = req.user ? req.user.id : null;
      const isPremiumVal = (is_premium === '1' || is_premium === 1 || is_premium === 'true' || is_premium === true) ? 1 : 0;
      const isDownloadableVal = (is_downloadable === undefined || is_downloadable === null || is_downloadable === '1' || is_downloadable === 1 || is_downloadable === 'true' || is_downloadable === true) ? 1 : 0;
      const finalAudioTitle = audio_title && String(audio_title).trim() !== '' ? String(audio_title).trim() : String(title).trim();

      const [result] = await pool.query(
        `INSERT INTO episodes (
          story_id, created_by, title, episode_number, position, description, publish_as, scheduled_at,
          audio_title, duration_seconds, duration_minutes, is_premium, is_downloadable,
          coins, audio_path, published_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          targetStoryId,
          createdById,
          String(title).trim(),
          epPosition,
          epPosition,
          description || null,
          publishAsMode,
          scheduledDateTime,
          finalAudioTitle,
          duration_seconds ? parseInt(duration_seconds, 10) : 0,
          duration_minutes ? parseFloat(duration_minutes) : null,
          isPremiumVal,
          isDownloadableVal,
          coinCost,
          audioFilePath,
          publishedAt,
        ]
      );

      const episodeId = result.insertId;

      // Refresh episodes count on parent story
      const [epCount] = await pool.query('SELECT COUNT(*) as cnt FROM episodes WHERE story_id = ?', [targetStoryId]);
      await pool.query('UPDATE stories SET episodes_count = ? WHERE id = ?', [epCount[0].cnt, targetStoryId]);

      const [newEp] = await pool.query(
        'SELECT e.*, s.title as story_title, s.cover_image_path as story_cover_image_path FROM episodes e JOIN stories s ON e.story_id = s.id WHERE e.id = ? LIMIT 1',
        [episodeId]
      );

      // ── Push: new episode — notify all followers of the story's author ───────
      PushNotificationSettings.isEnabled('push_notify_new_episode').then((on) => {
        if (!on) return;
        // Only push for immediately published episodes (not scheduled)
        if (publishAsMode === 'schedule_for_later') return;
        // Fetch story author + story title, then fetch author's followers
        pool.query(
          `SELECT s.user_id AS author_id, s.title AS story_title, u.name AS author_name
           FROM stories s JOIN users u ON u.id = s.user_id WHERE s.id = ? LIMIT 1`,
          [targetStoryId]
        ).then(([rows]) => {
          if (!rows.length) return;
          const { author_id, story_title, author_name } = rows[0];
          // Get all follower user IDs
          pool.query(
            'SELECT follower_id FROM user_follows WHERE following_id = ?',
            [author_id]
          ).then(([followers]) => {
            if (!followers.length) return;
            const followerIds = followers.map((f) => f.follower_id);
            PushNotificationService.sendEpisodeNotification({
              recipientUserIds: followerIds,
              episodeId,
              storyId: targetStoryId,
              episodeNumber: newEp[0]?.episode_number || '',
              episodeTitle: newEp[0]?.title || '',
              title: 'New Episode Available! 🎙️',
              body: `Ep ${newEp[0]?.episode_number || ''} - '${newEp[0]?.title || 'New Episode'}' is now available to listen.`,
            }).catch(() => { });
          }).catch(() => { });
        }).catch(() => { });
      }).catch(() => { });

      return ApiResponse.success(
        res,
        { episode: toEpisodeFieldsArray(newEp[0], storyRows[0].title, true) },
        'Episode created successfully.',
        201
      );
    } catch (error) {
      console.error('Create Episode Error:', error);
      return ApiResponse.error(res, 'Failed to create episode.', 500);
    }
  }

  /**
   * PUT / POST /api/v1/episodes/:id
   * Edit / Update an existing episode
   */
  static async update(req, res) {
    try {
      const episodeId = req.params.id || req.params.episode;
      const [epRows] = await pool.query('SELECT * FROM episodes WHERE id = ? LIMIT 1', [episodeId]);

      if (epRows.length === 0) {
        return ApiResponse.error(res, 'Episode not found.', 444);
      }

      const {
        title,
        episode_number,
        episode_no,
        position,
        description,
        publish_as,
        scheduled_at,
        schedule_date_time,
        audio_title,
        duration_seconds,
        duration_minutes,
        is_premium,
        coins,
        audio_file,
        audio_path,
      } = req.body || {};

      const updateFields = [];
      const queryParams = [];

      if (title !== undefined) {
        updateFields.push('`title` = ?');
        queryParams.push(String(title).trim());
      }
      const epPos = episode_number || episode_no || position;
      if (epPos !== undefined) {
        updateFields.push('`position` = ?');
        queryParams.push(parseInt(epPos, 10));
      }
      if (description !== undefined) {
        updateFields.push('`description` = ?');
        queryParams.push(description);
      }
      if (publish_as !== undefined) {
        updateFields.push('`publish_as` = ?');
        queryParams.push(publish_as);
      }
      const schedTime = scheduled_at || schedule_date_time;
      if (schedTime !== undefined) {
        updateFields.push('`scheduled_at` = ?');
        queryParams.push(schedTime);
      }
      if (audio_title !== undefined) {
        updateFields.push('`audio_title` = ?');
        queryParams.push(audio_title);
      }
      if (duration_seconds !== undefined) {
        updateFields.push('`duration_seconds` = ?');
        queryParams.push(parseInt(duration_seconds, 10));
      }
      if (duration_minutes !== undefined) {
        updateFields.push('`duration_minutes` = ?');
        queryParams.push(parseFloat(duration_minutes));
      }
      if (is_premium !== undefined) {
        const isPremiumVal = (is_premium === '1' || is_premium === 1 || is_premium === 'true' || is_premium === true) ? 1 : 0;
        updateFields.push('`is_premium` = ?');
        queryParams.push(isPremiumVal);
      }
      if (req.body.is_downloadable !== undefined) {
        const isDownVal = (req.body.is_downloadable === '1' || req.body.is_downloadable === 1 || req.body.is_downloadable === 'true' || req.body.is_downloadable === true) ? 1 : 0;
        updateFields.push('`is_downloadable` = ?');
        queryParams.push(isDownVal);
      }
      if (coins !== undefined) {
        updateFields.push('`coins` = ?');
        queryParams.push(parseInt(coins, 10));
      }

      const uploadedFile = req.file || (req.files && req.files.length > 0 ? (req.files.find(f => f.fieldname === 'audio_file' || f.fieldname === 'audio') || req.files[0]) : null);
      if (uploadedFile) {
        const { uploadToR2 } = require('../services/r2StorageService');
        const r2AudioUrl = await uploadToR2(uploadedFile, 'episodes');
        updateFields.push('`audio_path` = ?');
        queryParams.push(r2AudioUrl);
      } else if (typeof audio_file === 'string' || audio_path !== undefined) {
        updateFields.push('`audio_path` = ?');
        queryParams.push(audio_file || audio_path);
      }

      if (updateFields.length > 0) {
        queryParams.push(episodeId);
        await pool.query(
          `UPDATE episodes SET ${updateFields.join(', ')}, updated_at = NOW() WHERE id = ?`,
          queryParams
        );
      }

      const [updatedRows] = await pool.query(
        `SELECT e.*, s.title as story_title, s.cover_image_path as story_cover_image_path FROM episodes e JOIN stories s ON e.story_id = s.id WHERE e.id = ? LIMIT 1`,
        [episodeId]
      );

      return ApiResponse.success(
        res,
        { episode: toEpisodeFieldsArray(updatedRows[0], updatedRows[0].story_title, true) },
        'Episode updated successfully.'
      );
    } catch (error) {
      console.error('Update Episode Error:', error);
      return ApiResponse.error(res, 'Failed to update episode.', 500);
    }
  }

  /**
   * POST /api/v1/episodes/:id/unlock
   * Unlock premium episode using wallet coins
   */
  static async unlock(req, res) {
    try {
      const episodeId = req.params.id || req.params.episode;
      const userId = req.user.id;

      const [episodeRows] = await pool.query(
        'SELECT * FROM episodes WHERE id = ? LIMIT 1',
        [episodeId]
      );

      if (episodeRows.length === 0) {
        return ApiResponse.error(res, 'Episode not found.', 444);
      }

      const episode = episodeRows[0];
      if (!episode.is_premium) {
        return ApiResponse.success(res, { is_unlocked: true }, 'Episode is free.');
      }

      // Check if already unlocked
      const [existing] = await pool.query(
        'SELECT id FROM user_episode_unlocks WHERE user_id = ? AND episode_id = ? LIMIT 1',
        [userId, episodeId]
      );

      if (existing.length > 0) {
        return ApiResponse.success(res, { is_unlocked: true }, 'Episode is already unlocked.');
      }

      const rawUnlockType = String(
        req.body?.unlock_type ||
        req.body?.type ||
        req.query?.unlock_type ||
        req.query?.type ||
        ''
      ).trim().toLowerCase();

      const isAdUnlock = rawUnlockType === 'ad' || rawUnlockType === 'add' || rawUnlockType === 'rewarded' || rawUnlockType === 'rewarded_ad';

      const coinCost = Number(episode.coins || 0);
      const coinsDeducted = isAdUnlock ? 0 : coinCost;

      // Enforce ad-based episode unlock limit (resets 24 hours after user reaches episode_limit)
      let adUnlockLimit = 0;
      let adUnlocksToday = 0;
      let todayDate = null;
      if (isAdUnlock) {
        const dailySummary = await AdUnlockHistoryService.getUserDailySummary(userId);
        adUnlockLimit = dailySummary.episode_limit;
        adUnlocksToday = dailySummary.unlocked_by_ad;
        todayDate = dailySummary.date;

        if (dailySummary.max_limit_reached) {
          return res.status(422).json({
            success: false,
            message: `Ad unlock limit reached (${adUnlocksToday}/${adUnlockLimit}). Limit resets 24 hours after reaching the limit. Please unlock with coins or try again later.`,
            data: {
              episode_limit: adUnlockLimit,
              unlocked_by_ad: adUnlocksToday,
              remaining_unlocks: 0,
              max_limit_reached: true,
              limit_reached_at: dailySummary.limit_reached_at,
              reset_at: dailySummary.reset_at,
              remaining_reset_seconds: dailySummary.remaining_reset_seconds,
              date: todayDate,
            },
          });
        }
      }

      // Only verify user wallet balance if unlocking with coins
      if (!isAdUnlock && coinsDeducted > 0) {
        const [userRows] = await pool.query('SELECT wallet_balance FROM users WHERE id = ? LIMIT 1', [userId]);
        const currentBalance = Number(userRows[0]?.wallet_balance || 0);

        if (currentBalance < coinsDeducted) {
          return ApiResponse.error(
            res,
            `Insufficient coins. Required: ${coinsDeducted}, Available: ${currentBalance}`,
            422
          );
        }
      }

      // Execute unlock in transaction
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        // Deduct coins only when coinsDeducted > 0 (not for ad unlock)
        if (coinsDeducted > 0) {
          await connection.query(
            'UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ?',
            [coinsDeducted, userId]
          );
        }

        // Record unlock
        try {
          await connection.query(
            'INSERT INTO user_episode_unlocks (user_id, episode_id, coins_spent, unlock_type) VALUES (?, ?, ?, ?)',
            [userId, episodeId, coinsDeducted, isAdUnlock ? 'ad' : 'coins']
          );
        } catch (_) {
          await connection.query(
            'INSERT INTO user_episode_unlocks (user_id, episode_id, coins_spent) VALUES (?, ?, ?)',
            [userId, episodeId, coinsDeducted]
          );
        }

        // Record coin transaction entry only for coin-based unlocks (not for ad unlock)
        if (!isAdUnlock && coinsDeducted > 0) {
          await connection.query(
            `INSERT INTO coin_transactions
             (user_id, type, coins, plan_id, coin_pack_id, amount, transaction_type, payment_status, description, reference_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, 'spend', coinsDeducted, null, null, 0.00, 'debit', 'paid', `Unlocked Episode #${episode.position}: ${episode.title}`, String(episodeId)]
          );
        }

        // Fetch parent story to identify writer (for coin-based unlock earnings)
        if (!isAdUnlock && coinsDeducted > 0) {
          const [storyRows] = await connection.query('SELECT user_id, title FROM stories WHERE id = ? LIMIT 1', [episode.story_id]);
          if (storyRows.length > 0 && storyRows[0].user_id) {
            const writerId = storyRows[0].user_id;

            // Fetch system settings for revenue share % and coin conversion rate
            const [settingRows] = await connection.query(
              "SELECT `key`, `value` FROM settings WHERE `key` IN ('writer_revenue_share_percentage', 'coins_per_rupee')"
            );

            let sharePct = 70.0;
            let coinsPerRupee = 10.0;

            settingRows.forEach((s) => {
              if (s.key === 'writer_revenue_share_percentage' && s.value) {
                const val = parseFloat(s.value);
                if (!isNaN(val) && val >= 0) sharePct = val;
              }
              if (s.key === 'coins_per_rupee' && s.value) {
                const val = parseFloat(s.value);
                if (!isNaN(val) && val > 0) coinsPerRupee = val;
              }
            });

            // Calculate Writer share coins and INR rupee amount
            const writerCoins = parseFloat(((coinsDeducted * sharePct) / 100).toFixed(2));
            const rupeeAmount = parseFloat((writerCoins / coinsPerRupee).toFixed(2));

            // Record writer earnings
            await connection.query(
              `INSERT INTO writer_earnings (user_id, story_id, episode_id, amount, coins, source_type, description)
               VALUES (?, ?, ?, ?, ?, 'episode_unlock', ?)`,
              [
                writerId,
                episode.story_id,
                episodeId,
                rupeeAmount,
                writerCoins,
                `Unlocked Ep #${episode.position}: ${episode.title} (${sharePct}% share of ${coinsDeducted} coins)`
              ]
            );
          }
        }

        await connection.commit();
      } catch (txErr) {
        await connection.rollback();
        throw txErr;
      } finally {
        connection.release();
      }

      const result = toEpisodeFieldsArray(episode, null, true);
      const msg = isAdUnlock
        ? 'Episode unlocked successfully via Ad.'
        : 'Episode unlocked successfully.';
      const updatedSummary = isAdUnlock
        ? await AdUnlockHistoryService.getUserDailySummary(userId)
        : null;
      return ApiResponse.success(res, {
        episode: result,
        is_unlocked: true,
        unlock_type: isAdUnlock ? 'ad' : 'coins',
        coins_spent: coinsDeducted,
        ...(isAdUnlock && updatedSummary ? {
          date: updatedSummary.date,
          episode_limit: updatedSummary.episode_limit,
          unlocked_by_ad: updatedSummary.unlocked_by_ad,
          remaining_unlocks: updatedSummary.remaining_unlocks,
          max_limit_reached: updatedSummary.max_limit_reached,
          limit_reached_at: updatedSummary.limit_reached_at,
          reset_at: updatedSummary.reset_at,
          remaining_reset_seconds: updatedSummary.remaining_reset_seconds,
        } : {}),
      }, msg);
    } catch (error) {
      console.error('Unlock Episode Error:', error);
      return ApiResponse.error(res, 'Failed to unlock episode.', 500);
    }
  }

  /**
   * GET /api/v1/episodes/ad-unlock-history
   * GET /api/v1/user/episode-unlock-history
   * Returns today's (or specified date's) ad-based episode unlock history and daily limit status for the user.
   */
  static async adUnlockHistory(req, res) {
    try {
      const userId = req.user.id;
      const targetDate = req.query.date && /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date).trim())
        ? String(req.query.date).trim()
        : null;

      const summary = await AdUnlockHistoryService.getUserDailySummary(userId, targetDate);

      return ApiResponse.success(res, summary, 'Episode unlock history fetched successfully.');
    } catch (error) {
      console.error('Ad Unlock History Error:', error);
      return ApiResponse.error(res, 'Failed to fetch episode unlock history.', 500);
    }
  }

  /**
   * POST /api/v1/episodes/calculate-coins
   * GET  /api/v1/episodes/calculate-coins
   * POST /api/v1/stories/:storyId/episodes/calculate-coins
   *
   * Calculates coins required to unlock episodes up to `episode_no` for a given `story_id`.
   * Finds the last unlocked episode before `episode_no` (e.g. 18).
   * Sums coins for all locked episodes between `from_episode` (18) and `to_episode` (20).
   * Already unlocked episodes are excluded from the total coins sum.
   *
   * Request body / query params:
   *   story_id     : number (required) - Story ID
   *   episode_no   : number (required) - Target episode number (or to_episode)
   *   from_episode : number (optional) - Explicit starting episode if provided
   *
   * Response data:
   *   { from_episode: 18, to_episode: 20, total_coins: 50 }
   */
  static async calculateCoins(req, res) {
    try {
      const storyId =
        req.body?.story_id ||
        req.query?.story_id ||
        req.params?.storyId ||
        req.body?.storyId ||
        req.query?.storyId;

      let targetEpisodeNoRaw =
        req.body?.episode_no ??
        req.body?.episode_number ??
        req.body?.to_episode ??
        req.body?.to ??
        req.body?.end_episode ??
        req.body?.position ??
        req.query?.episode_no ??
        req.query?.episode_number ??
        req.query?.to_episode ??
        req.query?.to ??
        req.query?.end_episode ??
        req.query?.position;

      let explicitFrom =
        req.body?.from_episode ??
        req.body?.from ??
        req.body?.start_episode ??
        req.query?.from_episode ??
        req.query?.from ??
        req.query?.start_episode;

      const rawRange =
        req.body?.range ||
        req.query?.range ||
        req.body?.episode_range ||
        req.query?.episode_range;

      if (rawRange && typeof rawRange === 'string') {
        const match = rawRange.trim().match(/^(\d+)\s*(?:to|-|:)\s*(\d+)$/i);
        if (match) {
          if (explicitFrom === undefined || explicitFrom === null) explicitFrom = parseInt(match[1], 10);
          if (targetEpisodeNoRaw === undefined || targetEpisodeNoRaw === null) targetEpisodeNoRaw = parseInt(match[2], 10);
        }
      }

      const targetEpisodeId = req.body?.episode_id || req.query?.episode_id;
      const userId = req.user ? req.user.id : null;

      if (!storyId) {
        return ApiResponse.error(res, 'story_id is required.', 422);
      }

      // Verify story exists
      const [storyRows] = await pool.query(
        'SELECT id, title FROM stories WHERE id = ? LIMIT 1',
        [storyId]
      );
      if (storyRows.length === 0) {
        return ApiResponse.error(res, 'Story not found.', 404);
      }

      // Fetch all episodes of this story sorted by position / episode_number
      const [episodes] = await pool.query(
        `SELECT id, story_id, title, position, episode_number, is_premium, coins
         FROM episodes
         WHERE story_id = ?
         ORDER BY COALESCE(position, episode_number, id) ASC, id ASC`,
        [storyId]
      );

      if (episodes.length === 0) {
        return ApiResponse.error(res, 'No episodes found for this story.', 404);
      }

      // Check user unlocked status from user_episode_unlocks (specific coin purchases)
      const userUnlockedEpisodeIds = new Set();
      if (userId) {
        const [unlocks] = await pool.query(
          'SELECT episode_id FROM user_episode_unlocks WHERE user_id = ?',
          [userId]
        );
        unlocks.forEach((u) => {
          if (u.episode_id !== null && u.episode_id !== undefined) {
            userUnlockedEpisodeIds.add(Number(u.episode_id));
          }
        });
      }

      // Map episodes with consistent numbering and unlocked status
      const mappedEpisodes = episodes.map((ep) => {
        const epNo = Number(ep.episode_number || ep.position || 1);
        const isPremium = Number(ep.is_premium) === 1;
        const isUnlocked = !isPremium || userUnlockedEpisodeIds.has(Number(ep.id));
        const rawCoins = Number(ep.coins);
        const coinCost = isPremium ? (!isNaN(rawCoins) && rawCoins > 0 ? rawCoins : 25) : 0;

        return {
          id: Number(ep.id),
          episode_no: epNo,
          position: Number(ep.position || ep.episode_number || 1),
          title: ep.title,
          is_premium: isPremium,
          is_unlocked: isUnlocked,
          coins: coinCost,
        };
      });

      // Determine target episode number
      let targetEpNo = null;
      if (targetEpisodeNoRaw !== undefined && targetEpisodeNoRaw !== null && targetEpisodeNoRaw !== '') {
        targetEpNo = parseInt(targetEpisodeNoRaw, 10);
      } else if (targetEpisodeId) {
        const matchEp = mappedEpisodes.find((e) => Number(e.id) === Number(targetEpisodeId));
        if (matchEp) {
          targetEpNo = matchEp.episode_no;
        }
      }

      if (targetEpNo === null || isNaN(targetEpNo) || targetEpNo <= 0) {
        return ApiResponse.error(res, 'Valid episode_no is required.', 422);
      }

      // Determine from_episode:
      // If user supplied explicit from_episode, use it;
      // otherwise find the first locked episode before or at targetEpNo (e.g. episode 11).
      let fromEpisode = 0;
      if (explicitFrom !== undefined && explicitFrom !== null && !isNaN(parseInt(explicitFrom, 10))) {
        fromEpisode = parseInt(explicitFrom, 10);
      } else {
        const lockedUpToTarget = mappedEpisodes
          .filter((ep) => ep.episode_no <= targetEpNo && !ep.is_unlocked)
          .sort((a, b) => a.episode_no - b.episode_no);

        if (lockedUpToTarget.length > 0) {
          fromEpisode = lockedUpToTarget[0].episode_no;
        } else {
          // If no episodes are locked (all free or already unlocked)
          fromEpisode = targetEpNo;
        }
      }

      // Filter all episodes in range: fromEpisode <= episode_no <= targetEpNo
      const episodesInRange = mappedEpisodes.filter(
        (ep) => ep.episode_no >= fromEpisode && ep.episode_no <= targetEpNo
      );

      // Sum coins for only locked episodes (already unlocked episodes are NOT considered)
      let totalCoins = 0;
      episodesInRange.forEach((ep) => {
        if (!ep.is_unlocked) {
          totalCoins += ep.coins;
        }
      });

      const fromEpObj = mappedEpisodes.find((ep) => ep.episode_no === fromEpisode);
      const toEpObj = mappedEpisodes.find((ep) => ep.episode_no === targetEpNo);

      return ApiResponse.success(res, {
        from_episode: fromEpisode,
        from_episode_id: fromEpObj ? Number(fromEpObj.id) : null,
        to_episode: targetEpNo,
        to_episode_id: toEpObj ? Number(toEpObj.id) : null,
        total_coins: totalCoins,
      }, 'Coins calculated successfully.');
    } catch (error) {
      console.error('Calculate Coins Error:', error);
      return ApiResponse.error(res, 'Failed to calculate coins.', 500);
    }
  }

  /**
   * Backward compatibility alias
   */
  static async calculateRangeCoins(req, res) {
    return EpisodeController.calculateCoins(req, res);
  }

  /**
   * Backward compatibility alias
   */
  static async unlockRange(req, res) {
    return EpisodeController.calculateCoins(req, res);
  }
}

module.exports = EpisodeController;

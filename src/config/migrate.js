const { pool } = require('./db');
require('dotenv').config();

async function runMigrations() {
  let connection;
  try {
    console.log('🔄 Running Comprehensive Database Migrations...');
    connection = await pool.getConnection();

    const dbName = process.env.DB_DATABASE || 'rozfm_db';
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\`;`);
    await connection.query(`USE \`${dbName}\`;`);

    // 1. Users table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`users\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(120) NOT NULL,
        \`email\` VARCHAR(255) NULL UNIQUE,
        \`phone\` VARCHAR(20) NULL UNIQUE,
        \`password\` VARCHAR(255) NULL,
        \`country\` VARCHAR(100) NULL,
        \`state\` VARCHAR(100) NULL,
        \`city\` VARCHAR(100) NULL,
        \`age_group\` VARCHAR(50) NULL,
        \`gender\` VARCHAR(50) NULL,
        \`avatar_path\` VARCHAR(512) NULL,
        \`bio\` TEXT NULL,
        \`is_verified\` TINYINT(1) DEFAULT 0,
        \`instagram_link\` VARCHAR(512) NULL,
        \`youtube_link\` VARCHAR(512) NULL,
        \`facebook_link\` VARCHAR(512) NULL,
        \`locale\` VARCHAR(10) NULL,
        \`subscription_type\` VARCHAR(50) DEFAULT 'free',
        \`wallet_balance\` DECIMAL(10, 2) DEFAULT 0.00,
        \`login_method\` VARCHAR(50) NULL,
        \`platform\` VARCHAR(50) DEFAULT 'android',
        \`device_token\` VARCHAR(512) NULL,
        \`device_type\` VARCHAR(50) DEFAULT 'android',
        \`is_blocked\` TINYINT(1) DEFAULT 0,
        \`blocked_at\` DATETIME NULL,
        \`last_login_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. OtpVerifications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`otp_verifications\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`phone\` VARCHAR(20) NOT NULL,
        \`otp\` VARCHAR(10) NOT NULL,
        \`device_token\` VARCHAR(512) NULL,
        \`device_type\` VARCHAR(50) NULL,
        \`expires_at\` DATETIME NOT NULL,
        \`verified_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Categories table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`categories\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`category_name\` VARCHAR(255) NOT NULL,
        \`category_image_path\` VARCHAR(512) NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed default categories if empty
    const [catCount] = await connection.query('SELECT COUNT(*) AS count FROM categories');
    if (catCount[0].count === 0) {
      await connection.query(`
        INSERT INTO categories (id, category_name) VALUES
        (1, 'Romance'),
        (2, 'Drama'),
        (3, 'Thriller'),
        (4, 'Horror'),
        (5, 'Fantasy'),
        (6, 'Mystery')
      `);
      console.log('🌱 Default categories seeded!');
    }

    // 4. User Categories pivot table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_categories\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`category_id\` INT NOT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_category_unique\` (\`user_id\`,\`category_id\`),
        CONSTRAINT \`fk_user_categories_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_user_categories_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 5. Banners table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`banners\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`title\` VARCHAR(255) NULL,
        \`image_path\` VARCHAR(512) NOT NULL,
        \`link_action\` VARCHAR(512) NULL,
        \`position\` VARCHAR(50) DEFAULT 'Home',
        \`starts_at\` DATETIME NULL,
        \`ends_at\` DATETIME NULL,
        \`is_active\` TINYINT(1) DEFAULT 1,
        \`sort_order\` INT DEFAULT 0,
        \`action_type\` VARCHAR(50) DEFAULT 'none',
        \`action_value\` VARCHAR(255) NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 6. Stories (formerly Series) table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`stories\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`slug\` VARCHAR(255) NULL,
        \`description\` TEXT NULL,
        \`category_id\` INT NULL,
        \`cover_image_path\` VARCHAR(512) NULL,
        \`banner_image_path\` VARCHAR(512) NULL,
        \`language\` VARCHAR(50) DEFAULT 'en',
        \`tags\` VARCHAR(512) NULL,
        \`status\` VARCHAR(50) NULL DEFAULT NULL,
        \`is_approved\` VARCHAR(50) NOT NULL DEFAULT 'Pending',
        \`admin_remarks\` TEXT NULL,
        \`release_status\` VARCHAR(50) NULL DEFAULT NULL,
        \`publish_date\` DATE NULL DEFAULT NULL,
        \`episodes_count\` INT DEFAULT 0,
        \`listeners_count\` INT DEFAULT 0,
        \`total_views\` INT DEFAULT 0,
        \`shares_count\` INT DEFAULT 0,
        \`rating\` DECIMAL(3, 1) DEFAULT 0.0,
        \`is_premium\` TINYINT(1) DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_stories_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    try {
      await connection.query(`ALTER TABLE \`stories\` ADD COLUMN \`release_status\` VARCHAR(50) NULL DEFAULT NULL AFTER \`status\`;`);
    } catch (e) {
      // Column already exists
    }
    try {
      await connection.query(`ALTER TABLE \`stories\` ADD COLUMN \`publish_date\` DATE NULL DEFAULT NULL AFTER \`release_status\`;`);
    } catch (e) {
      // Column already exists
    }
    try {
      await connection.query(`ALTER TABLE \`stories\` MODIFY COLUMN \`status\` VARCHAR(50) NULL DEFAULT NULL;`);
      await connection.query(`ALTER TABLE \`stories\` MODIFY COLUMN \`release_status\` VARCHAR(50) NULL DEFAULT NULL;`);
      await connection.query(`ALTER TABLE \`stories\` MODIFY COLUMN \`publish_date\` DATE NULL DEFAULT NULL;`);
    } catch (e) { }

    // 7. Episodes table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`episodes\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`story_id\` INT NOT NULL,
        \`created_by\` INT NULL,
        \`episode_number\` INT NOT NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NULL,
        \`audio_path\` VARCHAR(512) NOT NULL,
        \`audio_title\` VARCHAR(255) NULL,
        \`duration\` INT DEFAULT 0,
        \`is_free\` TINYINT(1) DEFAULT 0,
        \`is_downloadable\` TINYINT(1) DEFAULT 1,
        \`coins\` INT DEFAULT 25,
        \`publish_as\` VARCHAR(50) DEFAULT 'publish_now',
        \`scheduled_at\` DATETIME NULL,
        \`tags\` VARCHAR(512) NULL,
        \`plays_count\` INT DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_episodes_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_episodes_created_by\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Safe Alter Table for existing installations
    const alterQueries = [
      "ALTER TABLE `stories` ADD COLUMN IF NOT EXISTS `is_approved` VARCHAR(50) NOT NULL DEFAULT 'Pending'",
      "ALTER TABLE `stories` ADD COLUMN IF NOT EXISTS `admin_remarks` TEXT NULL",
      "ALTER TABLE `stories` ADD COLUMN IF NOT EXISTS `tags` VARCHAR(512) NULL",
      "ALTER TABLE `stories` ADD COLUMN IF NOT EXISTS `shares_count` INT DEFAULT 0",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `created_by` INT NULL",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `episode_number` INT DEFAULT 1",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `position` INT DEFAULT 1",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `description` TEXT NULL",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `publish_as` VARCHAR(50) DEFAULT 'publish_now'",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `scheduled_at` DATETIME NULL",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `tags` VARCHAR(512) NULL",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `audio_title` VARCHAR(255) NULL",
      "ALTER TABLE `episodes` ADD COLUMN IF NOT EXISTS `is_downloadable` TINYINT(1) DEFAULT 1",
      "ALTER TABLE `episodes` ALTER COLUMN `coins` SET DEFAULT 25",
      "ALTER TABLE `languages` ADD COLUMN IF NOT EXISTS `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `role_id` INT NULL",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `role` VARCHAR(50) DEFAULT 'user'",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `bio` TEXT NULL",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `is_verified` TINYINT(1) DEFAULT 0",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `instagram_link` VARCHAR(512) NULL",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `youtube_link` VARCHAR(512) NULL",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `facebook_link` VARCHAR(512) NULL",
      "ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `rev_share_percentage` INT NULL",
      "ALTER TABLE `banners` ADD COLUMN IF NOT EXISTS `link_action` VARCHAR(512) NULL",
      "ALTER TABLE `banners` ADD COLUMN IF NOT EXISTS `starts_at` DATETIME NULL",
      "ALTER TABLE `banners` ADD COLUMN IF NOT EXISTS `ends_at` DATETIME NULL",
      "ALTER TABLE `banners` ADD COLUMN IF NOT EXISTS `sort_order` INT DEFAULT 0",
      "ALTER TABLE `banners` MODIFY COLUMN `position` VARCHAR(50) DEFAULT 'Home'",
      "ALTER TABLE `watch_histories` ADD COLUMN IF NOT EXISTS `total_duration_seconds` INT DEFAULT 0",
      "ALTER TABLE `watch_histories` ADD COLUMN IF NOT EXISTS `total_seconds_listened` INT DEFAULT 0",
      "ALTER TABLE `watch_histories` ADD COLUMN IF NOT EXISTS `completion_percentage` DECIMAL(5, 2) DEFAULT 0.00",
      "ALTER TABLE `watch_histories` ADD COLUMN IF NOT EXISTS `status` VARCHAR(50) DEFAULT 'playing'",
      "ALTER TABLE `watch_histories` ADD COLUMN IF NOT EXISTS `play_counted` TINYINT(1) DEFAULT 0",
      "ALTER TABLE `coin_sales` ADD COLUMN IF NOT EXISTS `product_id` VARCHAR(100) NULL",
      "ALTER TABLE `coin_sales` ADD COLUMN IF NOT EXISTS `description` TEXT NULL",
      "ALTER TABLE `coin_sales` ADD COLUMN IF NOT EXISTS `bonus` INT DEFAULT 0",
      "ALTER TABLE `coin_sales` ADD COLUMN IF NOT EXISTS `currency` VARCHAR(10) DEFAULT 'INR'",
      "ALTER TABLE `coin_sales` ADD COLUMN IF NOT EXISTS `region` VARCHAR(20) DEFAULT 'IN'",
      "ALTER TABLE `coin_transactions` ADD COLUMN IF NOT EXISTS `plan_id` INT NULL AFTER `coins`",
      "ALTER TABLE `coin_transactions` ADD COLUMN IF NOT EXISTS `coin_pack_id` INT NULL AFTER `plan_id`",
      "ALTER TABLE `coin_transactions` ADD COLUMN IF NOT EXISTS `amount` DECIMAL(10, 2) DEFAULT 0.00 AFTER `coin_pack_id`",
      "ALTER TABLE `coin_transactions` ADD COLUMN IF NOT EXISTS `transaction_type` ENUM('credit', 'debit') DEFAULT 'credit' AFTER `amount`",
      "ALTER TABLE `coin_transactions` ADD COLUMN IF NOT EXISTS `payment_status` VARCHAR(50) DEFAULT 'paid' AFTER `transaction_type`",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `price` DECIMAL(10,2) DEFAULT 0.00",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `is_trial` TINYINT(1) DEFAULT 0",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `trial_days` INT DEFAULT 0",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `duration_days` INT DEFAULT 30",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `original_price` DECIMAL(10,2) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `subtitle` VARCHAR(255) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `features` JSON NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `renew_plan_id` INT NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `sort_order` INT DEFAULT 0",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `is_active` TINYINT(1) DEFAULT 1",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `product_id` VARCHAR(100) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `base_plan_id` VARCHAR(50) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `description` TEXT NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `billing_period` VARCHAR(20) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `monthly_amount` DECIMAL(10,2) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `yearly_amount` DECIMAL(10,2) NULL",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `currency` VARCHAR(10) DEFAULT 'INR'",
      "ALTER TABLE `purchase_plans` ADD COLUMN IF NOT EXISTS `region` VARCHAR(20) NULL DEFAULT 'IN'",
      "ALTER TABLE `roles` ADD COLUMN IF NOT EXISTS `key_permissions` VARCHAR(255) NULL AFTER `permissions`",
    ];

    for (const alterSql of alterQueries) {
      try {
        await connection.query(alterSql);
      } catch (_) {
        // Ignore if column already exists in older MySQL versions
      }
    }

    try {
      await connection.query("ALTER TABLE `coin_sales` ADD COLUMN `bonus` INT DEFAULT 0 AFTER `coins`");
    } catch (_) { }

    // 8. Reviews table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`reviews\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`story_id\` INT NOT NULL,
        \`rating\` INT NOT NULL,
        \`review\` TEXT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_story_review_unique\` (\`user_id\`,\`story_id\`),
        CONSTRAINT \`fk_reviews_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_reviews_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 9. Comments table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`comments\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`story_id\` INT NOT NULL,
        \`parent_id\` INT NULL,
        \`comment\` TEXT NOT NULL,
        \`likes_count\` INT DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_comments_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_comments_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 10. Comment Likes table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`comment_likes\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`comment_id\` INT NOT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_comment_like_unique\` (\`user_id\`,\`comment_id\`),
        CONSTRAINT \`fk_comment_likes_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_comment_likes_comment\` FOREIGN KEY (\`comment_id\`) REFERENCES \`comments\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 11. Story Likes table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`story_likes\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`story_id\` INT NOT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_story_like_unique\` (\`user_id\`,\`story_id\`),
        CONSTRAINT \`fk_story_likes_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_story_likes_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 12. Bookmarks table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`bookmarks\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`story_id\` INT NOT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_bookmark_unique\` (\`user_id\`,\`story_id\`),
        CONSTRAINT \`fk_bookmarks_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_bookmarks_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 12b. Story Shares log table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`story_shares\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NULL,
        \`story_id\` INT NOT NULL,
        \`platform\` VARCHAR(50) NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX \`idx_story_shares_story\` (\`story_id\`),
        INDEX \`idx_story_shares_user\` (\`user_id\`),
        CONSTRAINT \`fk_story_shares_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 13. Watch History table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`watch_histories\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`story_id\` INT NOT NULL,
        \`episode_id\` INT NULL,
        \`progress_seconds\` INT DEFAULT 0,
        \`total_duration_seconds\` INT DEFAULT 0,
        \`total_seconds_listened\` INT DEFAULT 0,
        \`completion_percentage\` DECIMAL(5, 2) DEFAULT 0.00,
        \`status\` VARCHAR(50) DEFAULT 'playing',
        \`completed\` TINYINT(1) DEFAULT 0,
        \`play_counted\` TINYINT(1) DEFAULT 0,
        \`last_watched_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`watch_history_unique\` (\`user_id\`,\`story_id\`,\`episode_id\`),
        CONSTRAINT \`fk_watch_histories_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_watch_histories_story\` FOREIGN KEY (\`story_id\`) REFERENCES \`stories\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 14. Purchase Plans table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`purchase_plans\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`product_id\` VARCHAR(100) NULL,
        \`base_plan_id\` VARCHAR(50) NULL,
        \`name\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NULL,
        \`coins\` INT DEFAULT 0,
        \`bonus_coins\` INT DEFAULT 0,
        \`price\` DECIMAL(10, 2) NOT NULL,
        \`original_price\` DECIMAL(10, 2) NULL,
        \`monthly_amount\` DECIMAL(10, 2) NULL,
        \`yearly_amount\` DECIMAL(10, 2) NULL,
        \`currency\` VARCHAR(10) DEFAULT 'INR',
        \`region\` VARCHAR(20) DEFAULT 'IN',
        \`badge_text\` VARCHAR(100) NULL,
        \`is_popular\` TINYINT(1) DEFAULT 0,
        \`is_trial\` TINYINT(1) DEFAULT 0,
        \`trial_days\` INT DEFAULT 0,
        \`duration_days\` INT DEFAULT 30,
        \`billing_period\` VARCHAR(20) NULL,
        \`subtitle\` VARCHAR(255) NULL,
        \`features\` JSON NULL,
        \`renew_plan_id\` INT NULL,
        \`sort_order\` INT DEFAULT 0,
        \`is_active\` TINYINT(1) DEFAULT 1,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed Google Play subscription plans into purchase_plans
    const googlePlaySubscriptions = [
      {
        product_id: 'roz_pass',
        base_plan_id: 'monthly',
        name: 'Roz Pass',
        description: 'Full access to Roz FM audio series and episodes.',
        subtitle: 'Full access to Roz FM audio series and episodes.',
        price: 199.00,
        original_price: null,
        monthly_amount: 199.00,
        yearly_amount: null,
        duration_days: 30,
        billing_period: 'P1M',
        currency: 'INR',
        region: 'IN',
        badge_text: null,
        is_popular: 0,
        features: JSON.stringify(['Full access to Roz FM audio series and episodes', 'Ad-free listening', 'Offline downloads', 'Auto-renewing monthly']),
        sort_order: 1,
        status: 1,
        is_active: 1
      },
      {
        product_id: 'roz_saver',
        base_plan_id: 'six-month',
        name: 'Roz Saver',
        description: 'Full access to Roz FM for 6 months at just ₹150/month.',
        subtitle: 'Full access to Roz FM for 6 months at just ₹150/month.',
        price: 899.00,
        original_price: 1194.00,
        monthly_amount: 150.00,
        yearly_amount: null,
        duration_days: 180,
        billing_period: 'P6M',
        currency: 'INR',
        region: 'IN',
        badge_text: 'Save 25%',
        is_popular: 0,
        features: JSON.stringify(['Full access to Roz FM for 6 months', 'Just ₹150/month', 'Ad-free listening', 'Offline downloads', 'Auto-renewing every 6 months']),
        sort_order: 2,
        status: 1,
        is_active: 1
      },
      {
        product_id: 'roz_premium',
        base_plan_id: 'yearly',
        name: 'Roz Premium',
        description: 'Full access to Roz FM for 1 year at just ₹125/month.',
        subtitle: 'Full access to Roz FM for 1 year at just ₹125/month.',
        price: 1499.00,
        original_price: 2388.00,
        monthly_amount: 125.00,
        yearly_amount: 1499.00,
        duration_days: 365,
        billing_period: 'P1Y',
        currency: 'INR',
        region: 'IN',
        badge_text: 'Best Value',
        is_popular: 1,
        features: JSON.stringify(['Full access to Roz FM for 1 year', 'Just ₹125/month - Best Value', 'Ad-free listening', 'Offline downloads', 'Auto-renewing yearly']),
        sort_order: 3,
        status: 1,
        is_active: 1
      },
      {
        product_id: 'roz_pass',
        base_plan_id: 'six-month',
        name: 'Roz Pass (6 Months)',
        description: 'Full access to Roz FM audio series and episodes.',
        subtitle: 'Full access to Roz FM audio series and episodes.',
        price: 899.00,
        original_price: null,
        monthly_amount: 150.00,
        yearly_amount: null,
        duration_days: 180,
        billing_period: 'P6M',
        currency: 'INR',
        region: 'IN',
        badge_text: null,
        is_popular: 0,
        features: JSON.stringify(['Full access for 6 months']),
        sort_order: 4,
        status: 0,
        is_active: 0
      },
      {
        product_id: 'roz_pass',
        base_plan_id: 'yearly',
        name: 'Roz Pass (Yearly)',
        description: 'Full access to Roz FM audio series and episodes.',
        subtitle: 'Full access to Roz FM audio series and episodes.',
        price: 1499.00,
        original_price: null,
        monthly_amount: 125.00,
        yearly_amount: 1499.00,
        duration_days: 365,
        billing_period: 'P1Y',
        currency: 'INR',
        region: 'IN',
        badge_text: null,
        is_popular: 0,
        features: JSON.stringify(['Full access for 1 year']),
        sort_order: 5,
        status: 0,
        is_active: 0
      }
    ];

    for (const gp of googlePlaySubscriptions) {
      const [existingGp] = await connection.query(
        'SELECT id FROM purchase_plans WHERE product_id = ? AND base_plan_id = ? LIMIT 1',
        [gp.product_id, gp.base_plan_id]
      );
      if (existingGp.length === 0) {
        await connection.query(
          `INSERT INTO purchase_plans 
           (product_id, base_plan_id, name, description, subtitle, price, original_price, monthly_amount, yearly_amount, duration_days, billing_period, currency, region, badge_text, is_popular, features, sort_order, status, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [gp.product_id, gp.base_plan_id, gp.name, gp.description, gp.subtitle, gp.price, gp.original_price, gp.monthly_amount, gp.yearly_amount, gp.duration_days, gp.billing_period, gp.currency, gp.region, gp.badge_text, gp.is_popular, gp.features, gp.sort_order, gp.status, gp.is_active]
        );
      } else {
        await connection.query(
          `UPDATE purchase_plans 
           SET product_id = ?, base_plan_id = ?, name = ?, description = ?, subtitle = ?, price = ?, original_price = ?, monthly_amount = ?, yearly_amount = ?, duration_days = ?, billing_period = ?, currency = ?, region = ?, badge_text = ?, is_popular = ?, features = ?, sort_order = ?, status = ?, is_active = ?
           WHERE id = ?`,
          [gp.product_id, gp.base_plan_id, gp.name, gp.description, gp.subtitle, gp.price, gp.original_price, gp.monthly_amount, gp.yearly_amount, gp.duration_days, gp.billing_period, gp.currency, gp.region, gp.badge_text, gp.is_popular, gp.features, gp.sort_order, gp.status, gp.is_active, existingGp[0].id]
        );
      }
    }
    console.log('🌱 Google Play subscriptions seeded in purchase_plans!');

    // 15. Coin Sales table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`coin_sales\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`product_id\` VARCHAR(100) NULL,
        \`pack_name\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NULL,
        \`coins\` INT DEFAULT 0,
        \`bonus\` INT DEFAULT 0,
        \`amount\` DECIMAL(10, 2) NOT NULL,
        \`currency\` VARCHAR(10) DEFAULT 'INR',
        \`region\` VARCHAR(20) DEFAULT 'IN',
        \`is_best_value\` TINYINT(1) DEFAULT 0,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed Google Play coin packs into coin_sales
    const googlePlayCoinPacks = [
      { product_id: 'rozfm_welcome_19', pack_name: 'Welcome Offer (New User)', description: 'Unlock 50 coins as a special welcome deal.', amount: 19.0, coins: 50, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 0, status: 1 },
      { product_id: 'rozfm_starter_49', pack_name: 'Starter Pack', description: '100 Roz FM coins to binge audio episodes.', amount: 49.0, coins: 100, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 0, status: 1 },
      { product_id: 'rozfm_mini_99', pack_name: 'Mini Pack', description: '250 coins for casual listening.', amount: 99.0, coins: 250, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 0, status: 1 },
      { product_id: 'rozfm_popular_199', pack_name: 'Popular Pack', description: '600 coins - most loved by listeners.', amount: 199.0, coins: 600, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 1, status: 1 },
      { product_id: 'rozfm_value_399', pack_name: 'Value Pack', description: '1500 coins to unlock premium series.', amount: 399.0, coins: 1500, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 0, status: 1 },
      { product_id: 'rozfm_mega_799', pack_name: 'Mega Pack', description: '3500 coins for non-stop streaming.', amount: 799.0, coins: 3500, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 0, status: 1 },
      { product_id: 'rozfm_ultimate_1499', pack_name: 'Ultimate Pack', description: '7500 coins + best value for avid listeners.', amount: 1499.0, coins: 7500, bonus: 0, currency: 'INR', region: 'IN', is_best_value: 1, status: 1 }
    ];

    for (const gp of googlePlayCoinPacks) {
      const [existingGp] = await connection.query(
        'SELECT id FROM coin_sales WHERE product_id = ? OR pack_name = ? LIMIT 1',
        [gp.product_id, gp.pack_name]
      );
      if (existingGp.length === 0) {
        await connection.query(
          `INSERT INTO coin_sales 
           (product_id, pack_name, description, amount, coins, bonus, currency, region, is_best_value, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [gp.product_id, gp.pack_name, gp.description, gp.amount, gp.coins, gp.bonus, gp.currency, gp.region, gp.is_best_value, gp.status]
        );
      } else {
        await connection.query(
          `UPDATE coin_sales 
           SET product_id = ?, pack_name = ?, description = ?, amount = ?, coins = ?, bonus = ?, currency = ?, region = ?, is_best_value = ?, status = ?
           WHERE id = ?`,
          [gp.product_id, gp.pack_name, gp.description, gp.amount, gp.coins, gp.bonus, gp.currency, gp.region, gp.is_best_value, gp.status, existingGp[0].id]
        );
      }
    }
    console.log('🌱 Google Play coin packs seeded in coin_sales!');

    // 16. Coin Transactions table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`coin_transactions\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`type\` VARCHAR(50) NOT NULL,
        \`coins\` INT NOT NULL,
        \`plan_id\` INT NULL,
        \`coin_pack_id\` INT NULL,
        \`amount\` DECIMAL(10, 2) DEFAULT 0.00,
        \`transaction_type\` ENUM('credit', 'debit') DEFAULT 'credit',
        \`payment_status\` VARCHAR(50) DEFAULT 'paid',
        \`description\` VARCHAR(255) NULL,
        \`reference_id\` VARCHAR(255) NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_coin_transactions_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 17. Subscriptions table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`subscriptions\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`plan_id\` INT NULL,
        \`status\` VARCHAR(50) DEFAULT 'active',
        \`starts_at\` DATETIME NULL,
        \`expires_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_subscriptions_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 18. User Episode Unlocks table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_episode_unlocks\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`episode_id\` INT NOT NULL,
        \`coins_spent\` INT DEFAULT 0,
        \`unlock_type\` VARCHAR(50) DEFAULT 'coins',
        \`unlocked_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_episode_unlock_unique\` (\`user_id\`,\`episode_id\`),
        CONSTRAINT \`fk_unlocks_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_unlocks_episode\` FOREIGN KEY (\`episode_id\`) REFERENCES \`episodes\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 19. User Notification Settings table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_notification_settings\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL UNIQUE,
        \`new_episodes\` TINYINT(1) DEFAULT 1,
        \`promotions\` TINYINT(1) DEFAULT 1,
        \`recommendations\` TINYINT(1) DEFAULT 1,
        \`account_activity\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_notif_settings_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 20. Settings table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`settings\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`key\` VARCHAR(100) NOT NULL UNIQUE,
        \`value\` TEXT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 21. Languages table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`languages\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL,
        \`code\` VARCHAR(10) NOT NULL UNIQUE,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 22. Roles table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`roles\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL UNIQUE,
        \`display_name\` VARCHAR(100) NOT NULL,
        \`description\` TEXT NULL,
        \`permissions\` JSON NULL,
        \`key_permissions\` VARCHAR(255) NULL,
        \`is_system\` TINYINT(1) DEFAULT 0,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 23. FAQs table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`faqs\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`question\` TEXT NOT NULL,
        \`answer\` TEXT NOT NULL,
        \`position\` INT DEFAULT 0,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 24. Support FAQ Menus table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`support_faq_menus\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`title\` VARCHAR(255) NOT NULL,
        \`position\` INT DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 25. Support FAQ Questions table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`support_faq_questions\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`menu_id\` INT NOT NULL,
        \`question\` TEXT NOT NULL,
        \`answer\` TEXT NOT NULL,
        \`position\` INT DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_support_faq_menu\` FOREIGN KEY (\`menu_id\`) REFERENCES \`support_faq_menus\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 25.1 Coin FAQs table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`coin_faqs\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`icon\` VARCHAR(100) DEFAULT 'wallet',
        \`title\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NOT NULL,
        \`question\` TEXT NULL,
        \`answer\` TEXT NULL,
        \`position\` INT DEFAULT 0,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 25.2 Database Backups table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`database_backups\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`backup_code\` VARCHAR(50) NOT NULL UNIQUE,
        \`file_name\` VARCHAR(255) NULL,
        \`file_path\` VARCHAR(512) NULL,
        \`file_size_bytes\` BIGINT DEFAULT 0,
        \`size_formatted\` VARCHAR(50) DEFAULT '0 MB',
        \`status\` ENUM('pending', 'in_progress', 'success', 'failed') DEFAULT 'success',
        \`backup_type\` VARCHAR(50) DEFAULT 'automated',
        \`created_by\` INT NULL,
        \`notes\` TEXT NULL,
        \`restored_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [coinFaqsCount] = await connection.query('SELECT COUNT(*) AS count FROM coin_faqs');
    if (coinFaqsCount[0].count === 0) {
      await connection.query(`
        INSERT INTO coin_faqs (id, icon, title, description, question, answer, position, status) VALUES
        (1, 'wallet', 'Earn Coins', 'Watch short reward ads, complete daily listening goals & maintain your streak to earn free coins.', 'How do I earn free coins?', 'You can earn free coins by watching short reward ads, completing daily listening goals, and maintaining your daily streaks.', 1, 1),
        (2, 'shopping_bag', 'Buy Coin Packs', 'Purchase coin packs directly from My Store to get bonus coins instantly.', 'How do I buy coin packs?', 'You can purchase coin packs directly from My Store using secure payment options to get bonus coins instantly.', 2, 1),
        (3, 'lock', 'Unlock Episodes', 'Use your earned or purchased coins to unlock exclusive premium audio episodes.', 'How do I unlock audio episodes?', 'Use your earned or purchased coins to unlock exclusive premium audio episodes.', 3, 1)
      `);
      console.log('🌱 Default coin FAQs seeded!');
    }

    // Seed default roles if empty
    const [[{ roleCount }]] = await connection.query('SELECT COUNT(*) as roleCount FROM \`roles\`');
    if (roleCount === 0) {
      const defaultRoles = [
        {
          name: 'admin',
          display_name: 'Super Admin',
          description: 'Full administrative access to all backend resources and system settings.',
          permissions: JSON.stringify(['*']),
          key_permissions: 'Full access',
          is_system: 1,
          status: 1
        },
        {
          name: 'moderator',
          display_name: 'Content Moderator',
          description: 'Access to moderate user reviews, comments, and reported content.',
          permissions: JSON.stringify(['stories.view', 'stories.edit', 'episodes.manage', 'moderation.view', 'moderation.manage', 'reviews.manage', 'comments.manage']),
          key_permissions: 'Stories, Moderation',
          is_system: 1,
          status: 1
        },
        {
          name: 'finance',
          display_name: 'Finance',
          description: 'Financial management: transactions, withdrawals, revenue share, and earnings reports.',
          permissions: JSON.stringify(['payments.view', 'withdrawals.manage', 'creators.revshare', 'reports.export', 'coin_packs.manage', 'memberships.manage']),
          key_permissions: 'Payments, Withdrawals, Reports',
          is_system: 1,
          status: 1
        },
        {
          name: 'support',
          display_name: 'Support',
          description: 'Customer care operations with read-only access to users, tickets, and FAQ resources.',
          permissions: JSON.stringify(['users.view', 'tickets.read', 'faqs.manage', 'reports.manage']),
          key_permissions: 'Users, Tickets (read-only)',
          is_system: 1,
          status: 1
        },
        {
          name: 'creator',
          display_name: 'Content Creator',
          description: 'Access to Episode Management and story creation.',
          permissions: JSON.stringify(['stories.view', 'stories.create', 'episodes.manage']),
          key_permissions: 'Stories, Episodes',
          is_system: 1,
          status: 1
        },
        {
          name: 'user',
          display_name: 'Standard User',
          description: 'Regular app end-user role.',
          permissions: JSON.stringify([]),
          key_permissions: 'Standard App Access',
          is_system: 1,
          status: 1
        }
      ];

      for (const r of defaultRoles) {
        await connection.query(
          `INSERT INTO \`roles\` (\`name\`, \`display_name\`, \`description\`, \`permissions\`, \`key_permissions\`, \`is_system\`, \`status\`) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [r.name, r.display_name, r.description, r.permissions, r.key_permissions, r.is_system, r.status]
        );
      }
    }

    // Seed default languages if empty
    const [[{ langCount }]] = await connection.query('SELECT COUNT(*) as langCount FROM \`languages\`');
    if (langCount === 0) {
      const defaultLanguages = [
        { name: 'Hindi', code: 'hi' },
        { name: 'English', code: 'en' },
        { name: 'Tamil', code: 'ta' },
        { name: 'Telugu', code: 'te' },
        { name: 'Kannada', code: 'kn' },
        { name: 'Malayalam', code: 'ml' },
        { name: 'Bengali', code: 'bn' },
        { name: 'Marathi', code: 'mr' }
      ];

      for (const l of defaultLanguages) {
        await connection.query(
          `INSERT INTO \`languages\` (\`name\`, \`code\`) VALUES (?, ?)`,
          [l.name, l.code]
        );
      }
    }

    // Seed default admin user if empty
    const [adminCheck] = await connection.query('SELECT COUNT(*) as adminCount FROM `users` WHERE `role` = "admin" OR `email` = "admin@gmail.com"');
    if (adminCheck[0].adminCount === 0) {
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('123456', 10);
      await connection.query(`
        INSERT INTO \`users\` (\`name\`, \`email\`, \`phone\`, \`password\`, \`role\`, \`subscription_type\`, \`login_method\`)
        VALUES ('Admin', 'admin@gmail.com', '9876543210', ?, 'admin', 'premium', 'email')
      `, [hashedPassword]);
      console.log('🌱 Default admin user seeded (admin@gmail.com / 123456)');
    }

    // 26. Countries table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`countries\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL,
        \`code\` VARCHAR(10) NULL,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 27. States table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`states\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`country_id\` INT NOT NULL,
        \`name\` VARCHAR(100) NOT NULL,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_states_country\` FOREIGN KEY (\`country_id\`) REFERENCES \`countries\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 28. Cities table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`cities\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`state_id\` INT NOT NULL,
        \`name\` VARCHAR(100) NOT NULL,
        \`status\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_cities_state\` FOREIGN KEY (\`state_id\`) REFERENCES \`states\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed default Countries, States, Cities if countries table is empty
    const [[{ countryCount }]] = await connection.query('SELECT COUNT(*) as countryCount FROM `countries`');
    if (countryCount === 0) {
      const defaultCountries = [
        { name: 'India', code: 'IN' },
        { name: 'United States', code: 'US' },
        { name: 'United Kingdom', code: 'GB' },
        { name: 'Canada', code: 'CA' },
        { name: 'Australia', code: 'AU' },
        { name: 'United Arab Emirates', code: 'AE' },
      ];

      for (const c of defaultCountries) {
        await connection.query('INSERT INTO `countries` (`name`, `code`, `status`) VALUES (?, ?, 1)', [c.name, c.code]);
      }
      console.log('🌱 Default countries seeded');

      // Fetch inserted country IDs
      const [countryRows] = await connection.query('SELECT id, code FROM `countries`');
      const countryMap = {};
      countryRows.forEach(r => { countryMap[r.code] = r.id; });

      if (countryMap['IN']) {
        const indiaStates = [
          { name: 'Maharashtra', code: 'MH' },
          { name: 'Gujarat', code: 'GJ' },
          { name: 'Delhi', code: 'DL' },
          { name: 'Karnataka', code: 'KA' },
          { name: 'Tamil Nadu', code: 'TN' },
          { name: 'Uttar Pradesh', code: 'UP' },
          { name: 'Rajasthan', code: 'RJ' },
          { name: 'West Bengal', code: 'WB' },
          { name: 'Telangana', code: 'TS' },
          { name: 'Kerala', code: 'KL' },
        ];

        for (const s of indiaStates) {
          await connection.query('INSERT INTO `states` (`country_id`, `name`, `status`) VALUES (?, ?, 1)', [countryMap['IN'], s.name]);
        }
      }

      if (countryMap['US']) {
        const usStates = [
          { name: 'California', code: 'CA' },
          { name: 'New York', code: 'NY' },
          { name: 'Texas', code: 'TX' },
          { name: 'Florida', code: 'FL' },
          { name: 'Illinois', code: 'IL' },
        ];

        for (const s of usStates) {
          await connection.query('INSERT INTO `states` (`country_id`, `name`, `status`) VALUES (?, ?, 1)', [countryMap['US'], s.name]);
        }
      }
      console.log('🌱 Default states seeded');

      // Fetch inserted state IDs
      const [stateRows] = await connection.query('SELECT id, name FROM `states`');
      const stateMap = {};
      stateRows.forEach(r => { stateMap[r.name] = r.id; });

      const defaultCities = [
        // Maharashtra
        { state: 'Maharashtra', name: 'Mumbai' },
        { state: 'Maharashtra', name: 'Pune' },
        { state: 'Maharashtra', name: 'Nagpur' },
        { state: 'Maharashtra', name: 'Nashik' },
        { state: 'Maharashtra', name: 'Thane' },
        // Gujarat
        { state: 'Gujarat', name: 'Ahmedabad' },
        { state: 'Gujarat', name: 'Surat' },
        { state: 'Gujarat', name: 'Vadodara' },
        { state: 'Gujarat', name: 'Rajkot' },
        // Delhi
        { state: 'Delhi', name: 'New Delhi' },
        // Karnataka
        { state: 'Karnataka', name: 'Bengaluru' },
        { state: 'Karnataka', name: 'Mysuru' },
        { state: 'Karnataka', name: 'Mangaluru' },
        // Tamil Nadu
        { state: 'Tamil Nadu', name: 'Chennai' },
        { state: 'Tamil Nadu', name: 'Coimbatore' },
        { state: 'Tamil Nadu', name: 'Madurai' },
        // Uttar Pradesh
        { state: 'Uttar Pradesh', name: 'Lucknow' },
        { state: 'Uttar Pradesh', name: 'Noida' },
        { state: 'Uttar Pradesh', name: 'Kanpur' },
        // California
        { state: 'California', name: 'Los Angeles' },
        { state: 'California', name: 'San Francisco' },
        { state: 'California', name: 'San Diego' },
        { state: 'California', name: 'San Jose' },
        // New York
        { state: 'New York', name: 'New York City' },
        { state: 'New York', name: 'Buffalo' },
        { state: 'New York', name: 'Rochester' },
      ];

      for (const city of defaultCities) {
        if (stateMap[city.state]) {
          await connection.query('INSERT INTO `cities` (`state_id`, `name`, `status`) VALUES (?, ?, 1)', [stateMap[city.state], city.name]);
        }
      }
      console.log('🌱 Default cities seeded');
    }

    // 29. User Follows table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_follows\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`follower_id\` INT NOT NULL,
        \`following_id\` INT NOT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_follow_unique\` (\`follower_id\`,\`following_id\`),
        CONSTRAINT \`fk_follows_follower\` FOREIGN KEY (\`follower_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_follows_following\` FOREIGN KEY (\`following_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 30. User Bank Details table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_bank_details\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`account_holder_name\` VARCHAR(255) NOT NULL,
        \`account_number\` VARCHAR(100) NOT NULL,
        \`bank_name\` VARCHAR(255) NOT NULL,
        \`ifsc_code\` VARCHAR(50) NOT NULL,
        \`branch_name\` VARCHAR(255) NULL,
        \`upi_id\` VARCHAR(255) NULL,
        \`account_type\` VARCHAR(50) DEFAULT 'savings',
        \`is_verified\` TINYINT(1) DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_bank_unique\` (\`user_id\`),
        CONSTRAINT \`fk_bank_details_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 31. User Streaks table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_streaks\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL UNIQUE,
        \`current_streak_days\` INT DEFAULT 0,
        \`best_streak_days\` INT DEFAULT 0,
        \`total_energy\` INT DEFAULT 0,
        \`shields_available\` INT DEFAULT 1,
        \`shield_progress_days\` INT DEFAULT 0,
        \`last_active_date\` DATE NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_user_streaks_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 32. User Daily Activity table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_daily_activity\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`activity_date\` DATE NOT NULL,
        \`listened_seconds\` INT DEFAULT 0,
        \`goal_minutes\` INT DEFAULT 15,
        \`is_goal_completed\` TINYINT(1) DEFAULT 0,
        \`is_reward_claimed\` TINYINT(1) DEFAULT 0,
        \`is_shield_used\` TINYINT(1) DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_daily_activity_unique\` (\`user_id\`, \`activity_date\`),
        CONSTRAINT \`fk_daily_activity_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 33. User Streak Milestones table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_streak_milestones\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`milestone_id\` INT NOT NULL,
        \`is_collected\` TINYINT(1) DEFAULT 0,
        \`collected_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_streak_milestone_unique\` (\`user_id\`, \`milestone_id\`),
        CONSTRAINT \`fk_streak_milestones_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 34. User Streak Achievements table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_streak_achievements\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`achievement_id\` INT NOT NULL,
        \`is_earned\` TINYINT(1) DEFAULT 0,
        \`earned_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_streak_achievement_unique\` (\`user_id\`, \`achievement_id\`),
        CONSTRAINT \`fk_streak_achievements_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 34b. Coupon Codes table (Admin: Coins & Premium → Coupon Codes)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`coupon_codes\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`code\` VARCHAR(50) NOT NULL UNIQUE,
        \`discount_type\` ENUM('percentage', 'fixed_amount', 'bonus_coins') NOT NULL DEFAULT 'percentage',
        \`discount_value\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        \`description\` VARCHAR(255) NULL,
        \`applicable_target\` VARCHAR(100) NULL DEFAULT 'all',
        \`max_redemptions\` INT NULL DEFAULT NULL,
        \`redemptions_count\` INT NOT NULL DEFAULT 0,
        \`user_limit\` INT DEFAULT 1,
        \`min_order_amount\` DECIMAL(10,2) DEFAULT 0.00,
        \`expires_at\` DATETIME NULL,
        \`status\` TINYINT(1) DEFAULT 1,
        \`is_active\` TINYINT(1) DEFAULT 1,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const defaultSettings = [
      // Payment Keys Settings (Razorpay, Google Play, Apple StoreKit)
      { key: 'payment_key_razorpay_name', value: 'Razorpay' },
      { key: 'payment_key_razorpay_key_id', value: 'rzp_live_987654321092ac' },
      { key: 'payment_key_razorpay_key_secret', value: 'rzp_sec_9876543210' },
      { key: 'payment_key_razorpay_mode', value: 'Live' },
      { key: 'payment_key_razorpay_status', value: 'active' },

      { key: 'payment_key_google_play_name', value: 'Google Play' },
      { key: 'payment_key_google_play_key_id', value: 'gpa_332198765410df' },
      { key: 'payment_key_google_play_key_secret', value: 'gpa_sec_3321987654' },
      { key: 'payment_key_google_play_mode', value: 'Live' },
      { key: 'payment_key_google_play_status', value: 'active' },

      { key: 'payment_key_apple_storekit_name', value: 'Apple StoreKit' },
      { key: 'payment_key_apple_storekit_key_id', value: 'app_112233445566e1' },
      { key: 'payment_key_apple_storekit_key_secret', value: 'app_sec_1122334455' },
      { key: 'payment_key_apple_storekit_mode', value: 'Live' },
      { key: 'payment_key_apple_storekit_status', value: 'active' },
      // Maintenance Mode Settings
      { key: 'maintenance_mode_active', value: 'false' },
      { key: 'maintenance_message', value: "We're upgrading Roz FM for you. Back shortly!" },
      { key: 'scheduled_start', value: '02 Aug 2026, 2:00 AM IST' },
      { key: 'scheduled_end', value: '02 Aug 2026, 4:00 AM IST' },
      // Security Settings
      { key: 'require_2fa_for_admins', value: 'false' },
      { key: 'session_timeout', value: '15 minutes' },
      { key: 'max_login_attempts', value: '3' },
      { key: 'ip_allowlist_enforced', value: 'false' },
    ];

    for (const s of defaultSettings) {
      await connection.query(
        `INSERT INTO \`settings\` (\`key\`, \`value\`) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE \`value\` = IF(\`value\` IS NULL OR \`value\` = '', VALUES(\`value\`), \`value\`)`,
        [s.key, s.value]
      );
    }

    // 35. Notifications table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`notifications\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`type\` VARCHAR(50) DEFAULT 'system',
        \`title\` VARCHAR(255) NOT NULL,
        \`message\` TEXT NOT NULL,
        \`avatar_path\` VARCHAR(512) NULL,
        \`icon_type\` VARCHAR(50) DEFAULT 'bell',
        \`action_type\` VARCHAR(50) DEFAULT 'none',
        \`action_id\` VARCHAR(255) NULL,
        \`is_read\` TINYINT(1) DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_notifications_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 36. Writer Badges table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`writer_badges\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`badge_key\` VARCHAR(100) NOT NULL UNIQUE,
        \`title\` VARCHAR(255) NOT NULL,
        \`description\` VARCHAR(512) NOT NULL,
        \`requirement_text\` VARCHAR(512) NOT NULL,
        \`target_value\` INT DEFAULT 0,
        \`icon_type\` VARCHAR(50) DEFAULT 'star',
        \`theme_color\` VARCHAR(50) DEFAULT 'purple',
        \`badge_color_hex\` VARCHAR(20) DEFAULT '#8B5CF6',
        \`sort_order\` INT DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 37. User Writer Badges table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_writer_badges\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`badge_key\` VARCHAR(100) NOT NULL,
        \`earned_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_badge_unique\` (\`user_id\`, \`badge_key\`),
        CONSTRAINT \`fk_user_writer_badges_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 38. Writer Earnings table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`writer_earnings\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`story_id\` INT NULL,
        \`episode_id\` INT NULL,
        \`amount\` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        \`coins\` DECIMAL(10, 2) DEFAULT 0.00,
        \`source_type\` VARCHAR(50) DEFAULT 'episode_unlock',
        \`description\` VARCHAR(255) NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_writer_earnings_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 39. User Bank Details table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`user_bank_details\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`account_holder_name\` VARCHAR(255) NULL,
        \`account_number\` VARCHAR(100) NULL,
        \`bank_name\` VARCHAR(255) NULL,
        \`ifsc_code\` VARCHAR(50) NULL,
        \`branch_name\` VARCHAR(255) NULL,
        \`upi_id\` VARCHAR(255) NULL,
        \`account_type\` VARCHAR(50) DEFAULT 'savings',
        \`is_verified\` TINYINT(1) DEFAULT 0,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`user_bank_details_user_unique\` (\`user_id\`),
        CONSTRAINT \`fk_user_bank_details_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 40. Writer Withdrawals table (Simplified Option A)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`writer_withdrawals\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`amount\` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        \`description\` TEXT NULL,
        \`status\` ENUM('pending', 'paid', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        \`transaction_reference\` VARCHAR(255) NULL,
        \`admin_notes\` TEXT NULL,
        \`rejection_reason\` TEXT NULL,
        \`requested_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`processed_at\` DATETIME NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_writer_withdrawals_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed default writer badges if table is empty
    const [[{ badgeCount }]] = await connection.query('SELECT COUNT(*) as badgeCount FROM `writer_badges`');
    if (badgeCount === 0) {
      const defaultBadges = [
        { key: 'premium_writer', title: 'Premium Writer', description: 'You are a Premium Writer', requirement: 'You are a Premium Writer', target: 1, icon: 'star', color: 'purple', hex: '#8B5CF6', order: 1 },
        { key: 'rising_star', title: 'Rising Star', description: 'Reach 10K listeners', requirement: 'Reach 10K listeners', target: 10000, icon: 'star', color: 'purple', hex: '#A855F7', order: 2 },
        { key: 'top_creator', title: 'Top Creator', description: 'Earn 50K plays in a month', requirement: 'Earn 50K plays in a month', target: 50000, icon: 'crown', color: 'gold', hex: '#F59E0B', order: 3 },
        { key: 'consistent_writer', title: 'Consistent Writer', description: 'Upload 10 episodes in a month', requirement: 'Upload 10 episodes in a month', target: 10, icon: 'check', color: 'teal', hex: '#14B8A6', order: 4 },
        { key: 'fan_favorite', title: 'Fan Favorite', description: 'Get 1000+ likes in a story', requirement: 'Get 1000+ likes in a story', target: 1000, icon: 'heart', color: 'orange', hex: '#F97316', order: 5 }
      ];

      for (const b of defaultBadges) {
        await connection.query(
          `INSERT INTO \`writer_badges\` (\`badge_key\`, \`title\`, \`description\`, \`requirement_text\`, \`target_value\`, \`icon_type\`, \`theme_color\`, \`badge_color_hex\`, \`sort_order\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [b.key, b.title, b.description, b.requirement, b.target, b.icon, b.color, b.hex, b.order]
        );
      }
      console.log('🌱 Default writer badges seeded successfully!');
    }

    // Seed default sample notifications for users if notifications table is empty
    const [[{ notifCount }]] = await connection.query('SELECT COUNT(*) as notifCount FROM `notifications`');
    if (notifCount === 0) {
      const [users] = await connection.query('SELECT id FROM `users` LIMIT 5');
      for (const u of users) {
        const uId = u.id;
        const now = new Date();
        const sampleNotifs = [
          {
            type: 'follower',
            title: 'New Follower',
            message: 'Riya Sharma started to follow you',
            icon_type: 'follower',
            action_type: 'user_profile',
            action_id: '10',
            is_read: 0,
            minutes_ago: 2,
          },
          {
            type: 'comment',
            title: 'New Comment',
            message: 'Mohit Verma commented on Ep 28',
            icon_type: 'comment',
            action_type: 'episode',
            action_id: '28',
            is_read: 0,
            minutes_ago: 10,
          },
          {
            type: 'trending',
            title: 'Episode Trending',
            message: 'Ep 26 is trending in Romance',
            icon_type: 'flame',
            action_type: 'episode',
            action_id: '26',
            is_read: 0,
            minutes_ago: 30,
          },
          {
            type: 'gift',
            title: 'New Gift Received',
            message: 'You received a gift',
            icon_type: 'gift',
            action_type: 'wallet',
            action_id: null,
            is_read: 0,
            minutes_ago: 60,
          },
          {
            type: 'payout',
            title: 'Payout Success',
            message: '₹4,120 sent to your UPI',
            icon_type: 'payout',
            action_type: 'wallet',
            action_id: null,
            is_read: 1,
            minutes_ago: 120,
          },
        ];

        for (const sn of sampleNotifs) {
          const createdAt = new Date(now.getTime() - sn.minutes_ago * 60 * 1000);
          await connection.query(
            `INSERT INTO \`notifications\` (user_id, type, title, message, icon_type, action_type, action_id, is_read, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [uId, sn.type, sn.title, sn.message, sn.icon_type, sn.action_type, sn.action_id, sn.is_read, createdAt]
          );
        }
      }
      console.log('🌱 Sample notifications seeded successfully!');
    }

    // Episode Reports table (user-submitted reports on episodes)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`episode_reports\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`user_id\` INT NOT NULL,
        \`episode_id\` INT NOT NULL,
        \`story_id\` INT NULL DEFAULT NULL,
        \`reason\` VARCHAR(100) NULL DEFAULT NULL,
        \`message\` TEXT NULL,
        \`status\` ENUM('pending', 'reviewed', 'resolved', 'rejected') NOT NULL DEFAULT 'pending',
        \`admin_note\` TEXT NULL,
        \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX \`idx_episode_reports_user_id\` (\`user_id\`),
        INDEX \`idx_episode_reports_episode_id\` (\`episode_id\`),
        INDEX \`idx_episode_reports_story_id\` (\`story_id\`),
        INDEX \`idx_episode_reports_status\` (\`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('✅ Database migrations completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    if (connection) connection.release();
    if (require.main === module) {
      await pool.end();
    }
  }
}

if (require.main === module) {
  runMigrations();
}

module.exports = runMigrations;

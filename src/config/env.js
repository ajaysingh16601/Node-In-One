import dotenv from 'dotenv';

dotenv.config();

class ConfigManager {
  constructor() {
    this.configCache = null;
    this.isInitialized = false;
  }

  // Build config object from environment variables only
  buildConfigFromEnv() {
    // Validate required JWT secrets
    if (!process.env.JWT_SECRET) {
      console.warn('⚠️ JWT_SECRET not found in environment variables. Please set it in .env file.');
    }
    if (!process.env.JWT_REFRESH_SECRET) {
      console.warn('⚠️ JWT_REFRESH_SECRET not found in environment variables. Please set it in .env file.');
    }

    return {
      port: process.env.PORT || 5000,
      jwt: {
        secret: process.env.JWT_SECRET,
        refreshSecret: process.env.JWT_REFRESH_SECRET,
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '2h',
      },
      devSecret: process.env.DEV_SECRET,
      dbUri: process.env.MONGODB_URI,
      oauth: {
        googleClientId: process.env.GOOGLE_CLIENT_ID,
        googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
      },
      email: {
        user: process.env.SENDGRID_API_KEY,
        pass: process.env.SENDGRID_VERIFIED_SENDER,
      },
      twillio: {
        sid: process.env.TWILIO_SID,
        token: process.env.TWILLIO_AUTH_TOKEN,
        phone: process.env.TWILIO_PHONE,
        server: process.env.TWILIO_Server,
        port: process.env.TWILIO_Ports,
        username: process.env.TWILIO_Username,
        password: process.env.TWILIO_Password,
      },
      emailjs: {
        serviceId: process.env.EMAILJS_SERVICE_ID,
        templateId: process.env.EMAILJS_TEMPLATE_ID,
        publicKey: process.env.EMAILJS_PUBLIC_KEY,
      },
      encryption: {
        key: process.env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production',
      },
      redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    };
  }

  // Initialize config (synchronous - no async calls)
  initializeConfig() {
    if (!this.isInitialized) {
      this.configCache = this.buildConfigFromEnv();
      this.isInitialized = true;
    }
    return this.configCache;
  }

  // Get config (synchronous for simplicity)
  getConfig() {
    if (!this.isInitialized) {
      this.initializeConfig();
    }
    return this.configCache;
  }

  // Refresh configuration
  refreshConfig() {
    this.configCache = null;
    this.isInitialized = false;
    return this.getConfig();
  }

  // Get specific config section
  getJWTConfig() {
    const config = this.getConfig();
    return config.jwt;
  }

  getDBConfig() {
    const config = this.getConfig();
    return config.dbUri;
  }

  getOAuthConfig() {
    const config = this.getConfig();
    return config.oauth;
  }
}

// Create singleton instance
const configManager = new ConfigManager();

// Export the config getter function
export const getConfig = () => configManager.getConfig();

// Export specific config getters
export const getJWTConfig = () => configManager.getJWTConfig();
export const getDBConfig = () => configManager.getDBConfig();
export const getOAuthConfig = () => configManager.getOAuthConfig();

// Export refresh function
export const refreshConfig = () => configManager.refreshConfig();

// Initialize config synchronously (no S3 or async calls)
export const config = configManager.initializeConfig();

export default configManager;
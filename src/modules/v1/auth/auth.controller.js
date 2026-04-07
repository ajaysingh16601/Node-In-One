// auth.controller.js
import * as OtpService from '../../../services/otp.service.js';
import * as AuthService from './auth.service.js';
import { generateJwtToken, generateToken, verifyToken } from '../../../utils/token.js';
import jwt from 'jsonwebtoken';
import TokenStore from '../../../models/TokenStore.js';
import { getJWTConfig } from '../../../config/env.js';
// Register

// Step 1: Request OTP for Registration
export const requestOtp = async (req, res) => {
  const { email } = req.body;
  const userExists = await AuthService.checkUserDetailsExists(email);
  if (userExists && userExists.isDeleted) {
    return res.status(400).json({ message: 'An account with this email was previously deleted. Do you want to restore it?' });
  }
  if (userExists) return res.status(400).json({ message: 'User already registered' });

  const result = await OtpService.requestOtp(email,'register');
  res.json(result);
};

// Step 2: Verify OTP and return registration token
export const verifyOtp = async (req, res) => {
  const { email, otp, secret } = req.body;
  await OtpService.verifyOtp({ email, otp, secret, type: 'register' });

  const registrationToken = await generateJwtToken({ userId: email }, '10m');
  res.json({ registrationToken });
};

// Step 3: Register user
export const register = async (req, res) => {
  const { username, password, registrationToken, firstname, lastname } = req.body;

  let email;
  try {
    const decoded = await verifyToken(registrationToken);
    email = decoded.userId; // we passed email in token
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired registration token' });
  }

  const result = await AuthService.registerUser({ username, email, password, firstname, lastname  });
  res.status(201).json(result);
};

// Login
// Step 1: Request OTP for Login
export const login = async (req, res) => {
  const { email, password } = req.body;
  
  try {
    // Validate request body
    if (!email || !password) {
      return res.status(400).json({ 
        message: 'Email and password are required',
        error: 'MISSING_CREDENTIALS'
      });
    }

    const result = await AuthService.handleLogin(email, password);
    console.log('result: ', result);
    res.status(200).json(result);
  } catch (err) {
    console.error('Login error:', err.message);
    
    // Provide specific error messages for different scenarios
    if (err.message.includes('Google')) {
      return res.status(400).json({ 
        message: err.message,
        error: 'OAUTH_ACCOUNT',
        suggestion: 'Use Google Sign-In button instead'
      });
    }
    
    if (err.message.includes('password data')) {
      return res.status(400).json({ 
        message: 'Invalid login data provided',
        error: 'INVALID_DATA'
      });
    }
    
    res.status(401).json({ 
      message: err.message,
      error: 'AUTH_FAILED'
    });
  }
};

// Step 2: Verify OTP and login
export const verifyLoginOtp = async (req, res) => {
  const { email, otp, secret } = req.body;
  try {
    const result = await AuthService.verifyOtpAndLogin(email, otp, secret);
    res.status(200).json(result);
  } catch (err) {
    res.status(401).json({ message: err.message });
  }
};


// OAuth
export const issueJWTForGoogleUser = async (req, res, next) => {
  try {
    const user = req.user;
    
    // Import helper for profile image resolution
    const { prepareUserForResponse } = (await import('../../../utils/profileImageResolver.js'));
    const s3PresignedURLManager = (await import('../../../utils/s3PresignedUrl.js')).default;
    
    // Resolve profileImageUrl based on priority (S3 > Google > null)
    const userForResponse = await prepareUserForResponse(user, s3PresignedURLManager, 3600);
    
    const tokens = await generateToken(user._id);

    res.status(200).json({ user: userForResponse, tokens });
  } catch (err) {
    next(err);
  }
};

// Refresh token
export const refreshToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) return res.status(400).json({ message: 'Refresh token is required' });

  try {
    const decoded = verifyToken(refreshToken, true);
    const newTokens = generateToken(decoded.userId);
    res.status(200).json(newTokens);
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
};

// Forgot password
// Step 1: Request OTP for Forgot Password
export const requestForgotOtp = async (req, res) => {
  const { email } = req.body;

  const exists = await AuthService.checkUserExists(email);
  if (!exists) return res.status(404).json({ message: 'User not found' });

  try {
    const result = await OtpService.requestOtp(email, 'reset');
    res.json({ message: 'OTP sent to your email', secret: result.secret, otp: result.otp });
  } catch (err) {
    res.status(429).json({ message: err.message });
  }
};

// Step 2: Verify OTP and return reset token
export const verifyForgotOtp = async (req, res) => {
  const { email, otp, secret } = req.body;

  try {
    await OtpService.verifyOtp({ email, otp, secret, type: 'reset' });
    // const resetToken = await generateToken(email, '15m'); // email passed as userId
        const jwtConfig = await getJWTConfig();
    const resetToken = jwt.sign({ userId: email }, jwtConfig.secret, { expiresIn: '15m' });
    res.json({ resetToken });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// Step 3: Reset password
export const resetPassword = async (req, res) => {

  const { newPassword, resetToken } = req.body;

  let email;
  try {
    const decoded = await verifyToken(resetToken);
    email = decoded.userId;
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired reset token' });
  }

  try {
    await AuthService.updateUserPassword(email, newPassword);
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to reset password' });
  }
};

// Change password
export const changePassword = async (req, res) => {
    const userId = req.user.userId;
    const { currentPassword, newPassword } = req.body;

    try {
        await AuthService.changeUserPassword(userId, currentPassword, newPassword);
        res.json({ message: 'Password changed successfully' });
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};

// Logout
export const logoutController = async (req, res) => {
  const { refreshToken } = req.body;
  const authHeader = req.headers.authorization;
  if (!refreshToken || typeof refreshToken !== 'string') {
    return res.status(400).json({ message: 'Refresh token is required' });
  }

  try {
    const deletedRefresh = await TokenStore.findOneAndDelete({ token: refreshToken, type: 'refresh' });
if (!deletedRefresh) {
  return res.status(200).json({ message: 'Already logged out or refresh token not found.' }); 
  // message = 'Already logged out or refresh token not found.';
}

    if (authHeader?.startsWith('Bearer ')) {
      const accessToken = authHeader.split(' ')[1];
      const decoded = jwt.decode(accessToken);

      if (decoded?.exp) {
        const expiresAt = new Date(decoded.exp * 1000);
        await TokenStore.create({
          token: accessToken,
          type: 'access',
          expiresAt,
        });
      }
    }

    return res.status(200).json({ message: 'Logout successful. Tokens invalidated.' });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};


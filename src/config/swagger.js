import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { config } from './env.js';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'NodeInOne API',
      version: '1.0.0',
      description: 'NodeInOne - Backend features integration project',
      contact: {
        name: 'NodeInOne Team',
      },
    },
    servers: [
      {
        url: `http://localhost:${config.port}/api/v1`,
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token obtained from login endpoint',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            _id: { type: 'string', description: 'User ID' },
            firstname: { type: 'string' },
            lastname: { type: 'string' },
            username: { type: 'string' },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string' },
            role: { type: 'string', enum: ['user', 'admin', 'moderator'] },
            kycStatus: { type: 'string', enum: ['not_submitted', 'pending', 'verified', 'rejected'] },
            profileImageUrl: { type: 'string' },
            bio: { type: 'string' },
            isDeleted: { type: 'boolean' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Conversation: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            type: { type: 'string', enum: ['direct', 'group'] },
            title: { type: 'string' },
            participants: { 
              type: 'array', 
              items: { type: 'string', description: 'User ID' } 
            },
            lastMessage: { type: 'string', description: 'Message ID' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Message: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            conversation: { type: 'string', description: 'Conversation ID' },
            sender: { type: 'string', description: 'User ID' },
            body: { type: 'string' },
            attachments: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  url: { type: 'string' },
                  name: { type: 'string' },
                  size: { type: 'number' },
                },
              },
            },
            readBy: { type: 'array', items: { type: 'string' } },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    tags: [
      { name: 'Auth', description: 'Authentication endpoints' },
      { name: 'Users', description: 'User management' },
      { name: 'Chat', description: 'Real-time chat' },
    ],
    paths: {
      // --- AUTH ENDPOINTS ---
      '/auth/otp/request': {
        post: {
          tags: ['Auth'],
          summary: 'Request OTP for registration',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                  },
                  required: ['email'],
                },
              },
            },
          },
          responses: {
            200: { description: 'OTP sent successfully' },
            400: { description: 'User already exists or deleted' },
          },
        },
      },
      '/auth/otp/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify OTP for registration',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                    otp: { type: 'string' },
                    secret: { type: 'string' },
                  },
                  required: ['email', 'otp', 'secret'],
                },
              },
            },
          },
          responses: {
            200: { description: 'OTP verified, returns registration token' },
          },
        },
      },
      '/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register a new user',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    username: { type: 'string' },
                    firstname: { type: 'string' },
                    lastname: { type: 'string' },
                    password: { type: 'string', minLength: 6 },
                    registrationToken: { type: 'string' },
                  },
                  required: ['username', 'firstname', 'lastname', 'password', 'registrationToken'],
                },
              },
            },
          },
          responses: {
            201: { description: 'User registered successfully' },
            401: { description: 'Invalid registration token' },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Login user',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string' },
                  },
                  required: ['email', 'password'],
                },
              },
            },
          },
          responses: {
            200: { description: 'Login successful' },
            401: { description: 'Invalid credentials' },
          },
        },
      },
      '/auth/login/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify OTP for login (2FA)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                    otp: { type: 'string' },
                    secret: { type: 'string' },
                  },
                  required: ['email', 'otp', 'secret'],
                },
              },
            },
          },
          responses: {
            200: { description: 'Login successful' },
          },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Auth'],
          summary: 'Refresh access token',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    refreshToken: { type: 'string' },
                  },
                  required: ['refreshToken'],
                },
              },
            },
          },
          responses: {
            200: { description: 'New tokens issued' },
            401: { description: 'Invalid refresh token' },
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Logout user',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    refreshToken: { type: 'string' },
                  },
                  required: ['refreshToken'],
                },
              },
            },
          },
          responses: {
            200: { description: 'Logout successful' },
          },
        },
      },
      '/auth/forgot-password/request': {
        post: {
          tags: ['Auth'],
          summary: 'Request password reset OTP',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                  },
                  required: ['email'],
                },
              },
            },
          },
          responses: {
            200: { description: 'OTP sent' },
            404: { description: 'User not found' },
          },
        },
      },
      '/auth/forgot-password/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify password reset OTP',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    email: { type: 'string', format: 'email' },
                    otp: { type: 'string' },
                    secret: { type: 'string' },
                  },
                  required: ['email', 'otp', 'secret'],
                },
              },
            },
          },
          responses: {
            200: { description: 'OTP verified, returns reset token' },
          },
        },
      },
      '/auth/forgot-password/reset': {
        post: {
          tags: ['Auth'],
          summary: 'Reset password',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    newPassword: { type: 'string', minLength: 8 },
                    confirmPassword: { type: 'string' },
                    resetToken: { type: 'string' },
                  },
                  required: ['newPassword', 'confirmPassword', 'resetToken'],
                },
              },
            },
          },
          responses: {
            200: { description: 'Password updated successfully' },
          },
        },
      },
      '/auth/change-password': {
        post: {
          tags: ['Auth'],
          summary: 'Change password',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    currentPassword: { type: 'string' },
                    newPassword: { type: 'string', minLength: 8 },
                    confirmPassword: { type: 'string' },
                  },
                  required: ['currentPassword', 'newPassword', 'confirmPassword'],
                },
              },
            },
          },
          responses: {
            200: { description: 'Password changed successfully' },
          },
        },
      },

      // --- USER ENDPOINTS ---
      '/users/profile': {
        get: {
          tags: ['Users'],
          summary: 'Get current user profile',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'User profile',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
            },
          },
        },
        put: {
          tags: ['Users'],
          summary: 'Update user profile',
          security: [{ bearerAuth: [] }],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    firstname: { type: 'string' },
                    lastname: { type: 'string' },
                    bio: { type: 'string' },
                    profileImageUrl: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Profile updated' },
          },
        },
      },
      '/users/list': {
        get: {
          tags: ['Users'],
          summary: 'List users',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'query', name: 'page', schema: { type: 'integer', default: 1 } },
            { in: 'query', name: 'limit', schema: { type: 'integer', default: 10 } },
          ],
          responses: {
            200: { description: 'List of users' },
          },
        },
      },
      '/users/account': {
        delete: {
          tags: ['Users'],
          summary: 'Delete user account',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'User account deleted' },
          },
        },
      },

      // --- CHAT ENDPOINTS ---
      '/chat/conversations': {
        get: {
          tags: ['Chat'],
          summary: 'List conversations',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'List of conversations',
              content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Conversation' } } } },
            },
          },
        },
        post: {
          tags: ['Chat'],
          summary: 'Create a conversation',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    participantIds: { 
                      type: 'array', 
                      items: { type: 'string' },
                      description: 'Array of user IDs to include in conversation'
                    },
                    type: { type: 'string', enum: ['direct', 'group'], default: 'direct' },
                    title: { type: 'string', description: 'Required for group chats' },
                  },
                  required: ['participantIds'],
                },
              },
            },
          },
          responses: {
            201: { description: 'Conversation created' },
          },
        },
      },
      '/chat/conversations/{conversationId}/messages': {
        get: {
          tags: ['Chat'],
          summary: 'Get messages for a conversation',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              in: 'path',
              name: 'conversationId',
              required: true,
              schema: { type: 'string' },
            },
            { in: 'query', name: 'limit', schema: { type: 'integer', default: 50 } },
            { in: 'query', name: 'before', schema: { type: 'string', format: 'date-time' }, description: 'Fetch messages before this timestamp' },
          ],
          responses: {
            200: {
              description: 'List of messages',
              content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Message' } } } },
            },
          },
        },
      },
      '/chat/conversations/{conversationId}/participants': {
        put: {
          tags: ['Chat'],
          summary: 'Add or remove participants (Group only)',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'path', name: 'conversationId', required: true, schema: { type: 'string' } },
          ],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    add: { type: 'array', items: { type: 'string' }, description: 'User IDs to add' },
                    remove: { type: 'array', items: { type: 'string' }, description: 'User IDs to remove' },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Participants updated' },
          },
        },
      },
      '/chat/conversations/{conversationId}': {
        put: {
          tags: ['Chat'],
          summary: 'Update group details',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'path', name: 'conversationId', required: true, schema: { type: 'string' } },
          ],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    avatar: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Group details updated' },
          },
        },
      },
      '/chat/conversations/{conversationId}/leave': {
        delete: {
          tags: ['Chat'],
          summary: 'Leave group conversation',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'path', name: 'conversationId', required: true, schema: { type: 'string' } },
          ],
          responses: {
            200: { description: 'Left group successfully' },
          },
        },
      },
    },
  },
  apis: [], 
};

const swaggerSpec = swaggerJsdoc(options);

export const setupSwagger = (app) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'NodeInOne API Documentation',
  }));

  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
};

export default swaggerSpec;

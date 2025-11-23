// src/modules/v1/chat/chat.controller.js
import * as ChatService from './chat.service.js';
import { Conversation, Message } from '../../../models/index.js';

export async function createConversation(req, res, next) {
  try {
    const { participantIds, type = 'direct', title } = req.body;
    let conv;
    if (type === 'direct' && participantIds.length === 1) {
      conv = await ChatService.findOrCreateDirect(req.user._id, participantIds[0]);
    } else {
      conv = await Conversation.create({ type, participants: [req.user._id, ...participantIds], title });
    }
    res.json({ ok: true, conversation: conv });
  } catch (err) {
    next(err);
  }
}

export async function listConversations(req, res, next) {
  try {
    const convs = await Conversation.find({ participants: req.user._id })
      .populate('participants', '_id firstname lastname email profileImageUrl lastSeen')
      .populate('lastMessage', '_id body sender createdAt')
      .sort({ updatedAt: -1 })
      .lean();

    const formattedConversations = convs.map(conv => {
      const participants = conv.participants.map(p => ({
        _id: p._id,
        name: `${p.firstname || ''} ${p.lastname || ''}`.trim() || p.email,
        email: p.email,
        avatar: p.profileImageUrl || null,
        isOnline: p.lastSeen ? (Date.now() - new Date(p.lastSeen).getTime()) < 5 * 60 * 1000 : false
      }));

      let lastMessage = null;
      if (conv.lastMessage) {
        lastMessage = {
          _id: conv.lastMessage._id,
          body: conv.lastMessage.body,
          sender: conv.lastMessage.sender,
          createdAt: conv.lastMessage.createdAt
        };
      }

      return {
        _id: conv._id,
        type: conv.type,
        title: conv.title,
        participants,
        lastMessage,
        unreadCount: 0,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt
      };
    });

    res.json({ ok: true, conversations: formattedConversations });
  } catch (err) {
    next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    const { conversationId } = req.params;
    const { limit = 50, before } = req.query;
    
    const messages = await ChatService.getMessages(conversationId, { limit: Number(limit), before });
    
    // Populate sender info for all messages
    const populatedMessages = await Message.populate(messages, {
      path: 'sender',
      select: '_id firstname lastname email profileImageUrl'
    });
    
    const formattedMessages = populatedMessages.map(msg => ({
      _id: msg._id,
      conversation: msg.conversation,
      sender: {
        _id: msg.sender._id,
        name: `${msg.sender.firstname || ''} ${msg.sender.lastname || ''}`.trim() || msg.sender.email,
        avatar: msg.sender.profileImageUrl || null
      },
      body: msg.body,
      attachments: msg.attachments || [],
      readBy: msg.readBy || [],
      deliveredTo: msg.deliveredTo || [],
      createdAt: msg.createdAt,
      updatedAt: msg.updatedAt
    }));
    
    res.json({ ok: true, messages: formattedMessages });
  } catch (err) {
    next(err);
  }
}

export async function updateParticipants(req, res, next) {
  try {
    const { conversationId } = req.params;
    const { add, remove } = req.body;
    const conv = await ChatService.updateParticipants(conversationId, req.user._id, { add, remove });
    res.json({ ok: true, conversation: conv });
  } catch (err) {
    next(err);
  }
}

export async function updateGroupDetails(req, res, next) {
  try {
    const { conversationId } = req.params;
    const { title, avatar } = req.body;
    const conv = await ChatService.updateGroupDetails(conversationId, req.user._id, { title, avatar });
    res.json({ ok: true, conversation: conv });
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const { conversationId } = req.params;
    const { body, tempId, attachments = [] } = req.body;
    
    const message = await ChatService.createMessage(conversationId, req.user._id, { body, attachments });
    
    const populatedMessage = await Message.findById(message._id)
      .populate('sender', '_id firstname lastname email profileImageUrl')
      .lean();
    
    const formattedMessage = {
      ...populatedMessage,
      sender: {
        _id: populatedMessage.sender._id,
        name: `${populatedMessage.sender.firstname || ''} ${populatedMessage.sender.lastname || ''}`.trim() || populatedMessage.sender.email,
        avatar: populatedMessage.sender.profileImageUrl || null
      }
    };
    
    res.json({ ok: true, message: formattedMessage });
  } catch (err) {
    next(err);
  }
}

export async function leaveGroup(req, res, next) {
  try {
    const { conversationId } = req.params;
    await ChatService.leaveGroup(conversationId, req.user._id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

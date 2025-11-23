// src/modules/user/user.service.js
import User from './user.model.js';

class UserService {
    async getUserById(id) {
        return await User.findOne({ _id: id, isDeleted: false });
    }

    async updateUser(id, data) {
        const user = await User.findOne({ _id: id, isDeleted: false }).select("-password").select("-googleId");
        if (!user) throw new Error("User not found");
        Object.assign(user, data);
        return await user.save();
    }

    async deleteUser(id) {
        // Soft delete user by setting isDeleted flag
        await User.updateOne({ _id: id }, { isDeleted: true, deletedAt: new Date() });
        return { message: 'User account deleted successfully' };
    }

    async listUsers({ page = 1, limit = 10 }) {
        const filter = { isDeleted: false };
        const skip = (page - 1) * limit;
        const users = await User.find(filter)
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });
        const total = await User.countDocuments(filter);
        return {
            users,
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        };
    }

    async getUsers({ search, limit = 10, exclude = [] }) {
        const filter = { 
            isDeleted: false,
            _id: { $nin: exclude }
        };

        if (search) {
            filter.$or = [
                { firstname: { $regex: search, $options: 'i' } },
                { lastname: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }

        const users = await User.find(filter)
            .select('_id firstname lastname email profileImageUrl lastSeen')
            .limit(parseInt(limit))
            .sort({ firstname: 1 })
            .lean();

        return users.map(user => ({
            _id: user._id,
            name: `${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email,
            email: user.email,
            avatar: user.profileImageUrl || null,
            isOnline: user.lastSeen ? (Date.now() - new Date(user.lastSeen).getTime()) < 5 * 60 * 1000 : false
        }));
    }

}

export default new UserService();

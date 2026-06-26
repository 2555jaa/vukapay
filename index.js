import { sequelize } from '../../../db.js';
import User from './user.model.js';
import Transaction from './transaction.model.js';
import Admin from './admin.model.js';
// Import other models here as you create them

const models = {
  User: User(sequelize),
  Transaction: Transaction(sequelize),
  Admin: Admin(sequelize),
  // Add other models here
};

// --- Define Associations ---

// User-Transaction Relationship
models.User.hasMany(models.Transaction, {
  foreignKey: 'senderId',
  as: 'sentTransactions',
});
models.User.hasMany(models.Transaction, {
  foreignKey: 'receiverId',
  as: 'receivedTransactions',
});
models.Transaction.belongsTo(models.User, {
  foreignKey: 'senderId',
  as: 'sender',
});
models.Transaction.belongsTo(models.User, {
  foreignKey: 'receiverId',
  as: 'receiver',
});

// You can add other associations here, for example:
// models.Admin.hasMany(models.AuditLog, { foreignKey: 'adminId' });
// models.AuditLog.belongsTo(models.Admin, { foreignKey: 'adminId' });

const db = {
  ...models,
  sequelize,
};

export default db;
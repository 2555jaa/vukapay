import { DataTypes, Model } from 'sequelize';

export default (sequelize) => {
  class Transaction extends Model {}

  Transaction.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    txRef: {
      type: DataTypes.STRING,
      unique: true,
      field: 'tx_ref',
    },
    senderId: {
      type: DataTypes.INTEGER,
      field: 'sender_id',
      references: {
        model: 'users',
        key: 'id',
      },
    },
    receiverId: {
      type: DataTypes.INTEGER,
      field: 'receiver_id',
      references: {
        model: 'users',
        key: 'id',
      },
    },
    amount: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    provider: {
      type: DataTypes.STRING,
    },
    note: {
      type: DataTypes.TEXT,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'pending',
    },
  }, {
    sequelize,
    modelName: 'Transaction',
    tableName: 'transactions',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false, // No 'updated_at' in the original schema
  });

  return Transaction;
};
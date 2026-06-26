import { DataTypes, Model } from 'sequelize';

export default (sequelize) => {
  class User extends Model {}

  User.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    fullName: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'full_name',
    },
    email: {
      type: DataTypes.STRING,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    phone: {
      type: DataTypes.STRING,
      unique: true,
    },
    passwordHash: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'password_hash',
    },
    balance: {
      type: DataTypes.BIGINT, // Use BIGINT to store currency in the smallest unit (e.g., cents)
      allowNull: false,
      defaultValue: 0,
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'TZS',
    },
    role: {
      type: DataTypes.STRING,
      defaultValue: 'user',
    },
    accountStatus: {
      type: DataTypes.STRING,
      defaultValue: 'active',
      field: 'account_status',
    },
    walletStatus: {
      type: DataTypes.STRING,
      defaultValue: 'active',
      field: 'wallet_status',
    },
    lastLoginAt: {
      type: DataTypes.DATE,
      field: 'last_login_at',
    },
  }, {
    sequelize,
    modelName: 'User',
    tableName: 'users',
    timestamps: true, // Enables createdAt and updatedAt
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  });

  return User;
};
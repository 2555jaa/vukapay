import { DataTypes, Model } from 'sequelize';

export default (sequelize) => {
  class AuditLog extends Model {}

  AuditLog.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    action: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    adminId: {
      type: DataTypes.INTEGER,
      field: 'admin_id',
      references: {
        model: 'admins',
        key: 'id',
      },
    },
    adminEmail: {
      type: DataTypes.STRING,
      field: 'admin_email',
    },
    targetType: {
      type: DataTypes.STRING,
      field: 'target_type',
    },
    targetId: {
      type: DataTypes.STRING,
      field: 'target_id',
    },
    metadata: {
      type: DataTypes.JSONB, // Use JSONB for efficient querying in PostgreSQL
    },
    ipAddress: {
      type: DataTypes.STRING,
      field: 'ip_address',
    },
  }, {
    sequelize,
    modelName: 'AuditLog',
    tableName: 'audit_logs',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false, // Audit logs are typically immutable
  });

  return AuditLog;
};
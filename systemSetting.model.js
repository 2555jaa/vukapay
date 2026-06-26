import { DataTypes, Model } from 'sequelize';

export default (sequelize) => {
  class SystemSetting extends Model {}

  SystemSetting.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    key: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    value: {
      type: DataTypes.TEXT,
    },
    updatedBy: {
      type: DataTypes.INTEGER,
      field: 'updated_by',
      references: {
        model: 'admins',
        key: 'id',
      },
    },
  }, {
    sequelize,
    modelName: 'SystemSetting',
    tableName: 'system_settings',
    timestamps: true,
    createdAt: false,
    updatedAt: 'updated_at',
  });

  return SystemSetting;
};
// Minimal Postgres-backed model layer for the raw-SQL database adapter used by this backend.
// The previous code referenced Sequelize models; however, the backend runs on raw SQL.
// This module provides only what the current controllers need.

import { get, all, run } from '../../config/db.js';

export const User = {
  async findOne({ where }) {
    // Support { where: { [Op.or]: [ {email:..}, {phone:..} ] } }
    // and also { where: { email: x } } / { where: { phone: x } }.

    if (!where || typeof where !== 'object') return null;

    // Detect Op.or shape from controllers.
    const or = where[Symbol.for('sequelize.or')] || where['$or'] || where.Op?.or || where[Object.keys(where).find(k => k.toLowerCase().includes('or'))];

    // Simpler: when controller passes {[Op.or]: whereClause}, the key is a symbol-like.
    const keys = Object.keys(where);
    const orKey = keys.find((k) => k.toLowerCase().includes('or'));

    let conditions = null;
    if (orKey && Array.isArray(where[orKey])) {
      conditions = where[orKey];
    } else if (Array.isArray(or)) {
      conditions = or;
    }

    if (conditions) {
      const orClauses = [];
      const params = [];

      for (const c of conditions) {
        const field = Object.keys(c)[0];
        orClauses.push(`${field} = ?`);
        params.push(c[field]);
      }

      const row = await get(
        `SELECT * FROM users WHERE ${orClauses.join(' OR ')} LIMIT 1`,
        params,
      );
      return row;
    }

    // Single condition
    const field = Object.keys(where)[0];
    const value = where[field];
    const row = await get(`SELECT * FROM users WHERE ${field} = ? LIMIT 1`, [value]);
    return row;
  },

  async create(data) {
    const result = await run(
      `INSERT INTO users (full_name, email, phone, password_hash, balance)
       VALUES (?, ?, ?, ?, ?)`,
      [data.fullName, data.email, data.phone, data.passwordHash, data.balance ?? 0],
    );
    return await get('SELECT * FROM users WHERE id = ?', [result.insertId]);
  },
};

export default {
  User,
};


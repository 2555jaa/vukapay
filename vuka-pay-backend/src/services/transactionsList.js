export const buildTransactionsListQuery = ({
  userId,
  page,
  pageSize,
  search,
  sortBy,
  sortDir,
}) => {
  const offset = (page - 1) * pageSize

  const orderBy = sortBy === 'amount' ? `t.amount ${sortDir}` : `t.created_at ${sortDir}`

  // search matches note or participant names
  const where = []
  const params = [userId, userId]
  where.push(`(t.sender_id = ? OR t.receiver_id = ?)`)

  let searchClause = ''
  if (search) {
    searchClause = `AND (
      LOWER(t.note) LIKE ? OR
      LOWER(s.full_name) LIKE ? OR
      LOWER(r.full_name) LIKE ?
    )`
    const q = `%${String(search).toLowerCase()}%`
    params.push(q, q, q)
  }

  const sql = `
    SELECT
      t.id,
      t.sender_id,
      t.receiver_id,
      t.amount,
      t.note,
      t.status,
      t.type,
      t.provider,
      t.created_at,
      s.full_name AS sender_name,
      r.full_name AS receiver_name
    FROM transactions t
    LEFT JOIN users s ON s.id = t.sender_id
    LEFT JOIN users r ON r.id = t.receiver_id
    WHERE ${where.join(' AND ')}
    ${searchClause}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `

  params.push(pageSize, offset)

  const countSql = `
    SELECT COUNT(*) AS total
    FROM transactions t
    LEFT JOIN users s ON s.id = t.sender_id
    LEFT JOIN users r ON r.id = t.receiver_id
    WHERE ${where.join(' AND ')}
    ${searchClause}
  `

  const countParams = search ? [...params.slice(0, params.length - 2)] : [userId, userId]

  return { sql, params, countSql, countParams }
}


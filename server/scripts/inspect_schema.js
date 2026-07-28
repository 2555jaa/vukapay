import { all } from '../config/db.js'

;(async () => {
  try {
    const rows = await all("PRAGMA table_info('transactions')")
    console.log(JSON.stringify(rows, null, 2))
  } catch (e) {
    console.error('ERR', e && e.message)
  }
})()

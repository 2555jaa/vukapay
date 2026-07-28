import 'dotenv/config';
import { run } from './config/db.js';

async function applyMigrations() {
  console.log('Applying database migrations...');
  try {
    // Add Foreign Keys (if they exist, this will throw an error, which we catch and ignore)
    try {
      await run('ALTER TABLE transactions ADD CONSTRAINT fk_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL');
      console.log('Added foreign key fk_sender');
    } catch (e) {
      console.log('fk_sender might already exist:', e.message);
    }
    
    try {
      await run('ALTER TABLE transactions ADD CONSTRAINT fk_receiver FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE SET NULL');
      console.log('Added foreign key fk_receiver');
    } catch (e) {
      console.log('fk_receiver might already exist:', e.message);
    }

    // Add Indexes
    try {
      await run('CREATE INDEX idx_transactions_sender_receiver ON transactions(sender_id, receiver_id, created_at DESC)');
      console.log('Added index idx_transactions_sender_receiver');
    } catch (e) {
      console.log('idx_transactions_sender_receiver might already exist:', e.message);
    }
    
    try {
      await run('CREATE INDEX idx_transactions_status_created ON transactions(status, created_at DESC)');
      console.log('Added index idx_transactions_status_created');
    } catch (e) {
      console.log('idx_transactions_status_created might already exist:', e.message);
    }

    console.log('Migrations complete.');
  } catch (error) {
    console.error('Migration error:', error);
  }
  process.exit(0);
}

applyMigrations();

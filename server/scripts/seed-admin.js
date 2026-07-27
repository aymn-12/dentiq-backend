require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const AdminUser = require('../models/AdminUser');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const existing = await AdminUser.findOne({ email: 'admin@dentiq.com' });
  if (existing) {
    console.log('Admin already exists:', existing.email);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await AdminUser.hashPassword('admin123456');
  const admin = await AdminUser.create({
    name: 'المدير',
    email: 'admin@dentiq.com',
    passwordHash,
    role: 'SUPER_ADMIN',
  });

  console.log('Admin created:', admin.email, 'Role:', admin.role);
  console.log('Password: admin123456');

  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});

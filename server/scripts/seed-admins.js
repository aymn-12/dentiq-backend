require('dotenv').config();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { connectMySQL } = require('../config/typeorm');

async function seedAdmins() {
  try {
    console.log('Connecting to MySQL database...');
    const dataSource = await connectMySQL();
    const adminRepo = dataSource.getRepository('AdminUser');

    const defaultPasswordHash = await bcrypt.hash('Admin@123456', 12);

    const adminsData = [
      {
        id: '6a67abf9ddb77975f303e3d4', // Keep existing primary admin ID
        name: 'المدير الرئيسي',
        email: 'admin@dentiq.com',
        role: 'SUPER_ADMIN',
      },
      {
        id: crypto.randomBytes(12).toString('hex'),
        name: 'مدير النظام 2',
        email: 'admin2@dentiq.com',
        role: 'ADMIN',
      },
      {
        id: crypto.randomBytes(12).toString('hex'),
        name: 'إدارة المبيعات 3',
        email: 'admin3@dentiq.com',
        role: 'ADMIN',
      },
    ];

    for (const item of adminsData) {
      const existing = await adminRepo.findOneBy({ email: item.email });
      if (existing) {
        console.log(`Admin user '${item.email}' already exists, updating role/name...`);
        existing.name = item.name;
        existing.role = item.role;
        await adminRepo.save(existing);
      } else {
        console.log(`Creating new admin user '${item.email}'...`);
        const newAdmin = adminRepo.create({
          id: item.id,
          name: item.name,
          email: item.email,
          passwordHash: defaultPasswordHash,
          role: item.role,
          attempts: 0,
          lockUntil: null,
        });
        await adminRepo.save(newAdmin);
      }
    }

    const allAdmins = await adminRepo.find();
    console.log('\n✅ Total Admin Users in Database:', allAdmins.length);
    console.log(allAdmins.map(a => ({ id: a.id, name: a.name, email: a.email, role: a.role })));

    await dataSource.destroy();
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin accounts:', error);
    process.exit(1);
  }
}

seedAdmins();

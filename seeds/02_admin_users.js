const bcrypt = require('bcryptjs');

exports.seed = async function(knex) {
  // Deletes ALL existing entries
  await knex('admin_users').del();
  
  // Hash password
  const hashedPassword = await bcrypt.hash('admin123', 12);
  
  // Inserts seed entries
  return knex('admin_users').insert([
    {
      username: 'admin',
      email: 'admin@imanum.uz',
      password: hashedPassword,
      role: 'super_admin',
      permissions: JSON.stringify([
        'users.read',
        'users.write',
        'users.delete',
        'investments.read',
        'investments.write',
        'investments.delete',
        'marketplace.read',
        'marketplace.write',
        'marketplace.delete',
        'transactions.read',
        'transactions.write',
        'installments.read',
        'installments.write',
        'reports.read',
        'settings.read',
        'settings.write',
        'admin.read',
        'admin.write',
        'admin.delete'
      ]),
      is_active: true
    },
    {
      username: 'moderator',
      email: 'moderator@imanum.uz',
      password: hashedPassword,
      role: 'moderator',
      permissions: JSON.stringify([
        'users.read',
        'investments.read',
        'marketplace.read',
        'transactions.read',
        'installments.read',
        'reports.read'
      ]),
      is_active: true
    }
  ]);
};

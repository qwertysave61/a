exports.up = function(knex) {
  return knex.schema.createTable('admin_users', function(table) {
    table.increments('id').primary();
    table.string('username', 50).unique().notNullable();
    table.string('email', 100).unique().notNullable();
    table.string('password', 255).notNullable();
    table.enum('role', ['super_admin', 'admin', 'moderator']).defaultTo('admin');
    table.json('permissions').defaultTo('[]');
    table.boolean('is_active').defaultTo(true);
    table.timestamp('last_login').nullable();
    table.timestamps(true, true);
    
    table.index('username');
    table.index('email');
    table.index('role');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('admin_users');
};

exports.up = function(knex) {
  return knex.schema.createTable('feature_change_logs', function(table) {
    table.increments('id').primary();
    table.integer('admin_id').unsigned().notNullable();
    table.string('feature_key', 100).notNullable();
    table.boolean('new_value').notNullable();
    table.enum('action', ['enable', 'disable', 'update']).notNullable();
    table.text('notes').nullable();
    table.timestamps(true, true);
    
    table.foreign('admin_id').references('id').inTable('admin_users').onDelete('CASCADE');
    table.index(['feature_key', 'created_at']);
    table.index(['admin_id', 'created_at']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('feature_change_logs');
};

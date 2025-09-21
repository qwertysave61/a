exports.up = function(knex) {
  return knex.schema.createTable('sub_feature_change_logs', function(table) {
    table.increments('id').primary();
    table.integer('admin_id').unsigned().notNullable();
    table.string('sub_feature_key', 100).notNullable();
    table.boolean('new_value').notNullable();
    table.enum('action', ['enable', 'disable', 'update']).notNullable();
    table.text('notes').nullable();
    table.timestamps(true, true);
    
    table.foreign('admin_id').references('id').inTable('admin_users').onDelete('CASCADE');
    table.index(['sub_feature_key', 'created_at']);
    table.index(['admin_id', 'created_at']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('sub_feature_change_logs');
};
